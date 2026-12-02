"""Native WebRTC video/audio with per-viewer cleanup and bounded frame queues."""
import asyncio
from dataclasses import dataclass, field
import logging
import json
import time

import av
from aiortc import (
    MediaStreamTrack,
    RTCConfiguration,
    RTCIceServer,
    RTCPeerConnection,
    RTCSessionDescription,
)
from aiortc.mediastreams import MediaStreamError
from aiortc.sdp import candidate_from_sdp
from homeassistant.components.camera.webrtc import WebRTCAnswer, WebRTCError

from .talkback import TalkRefused, UnsupportedTalkFormat
from .ice_cleanup import protect_peer_ice
from .localization import language_for

_LOGGER = logging.getLogger(__name__)

_DEFAULT_STUN_URLS = [
    "stun:stun.home-assistant.io:3478",
    "stun:stun.home-assistant.io:80",
]


async def _resumed_microphone_frame(track, previous_time, still_allowed):
    """Require a fresh, paced RTP sequence after HA detached its sender track."""
    loop = asyncio.get_running_loop()
    first_arrival = last_arrival = first_media = None
    count = 0
    while still_allowed():
        frame = await track.recv()
        now, media = loop.time(), frame.time
        if media is None or (previous_time is not None and media <= previous_time):
            first_arrival = None
            continue
        if (first_arrival is None or not .004 <= now - last_arrival <= .15
                or previous_time is None or media - previous_time > .15):
            first_arrival, first_media, count = now, media, 0
        last_arrival, previous_time = now, media
        count += 1
        elapsed = now - first_arrival
        if count >= 5 and elapsed >= .12:
            if abs(elapsed - (media - first_media)) <= .08:
                return frame
            first_arrival = None
    return None


def _stream_error(hub, exc):
    """Only fixed, allowlisted errors may reach the player."""
    reason = getattr(exc, 'reason', None)
    if reason == 'auth_code_rejected':
        entry = getattr(hub, 'entry', None)
        config = getattr(getattr(hub, 'hass', None), 'config', None)
        language = language_for(getattr(entry, 'data', {}), getattr(config, 'language', 'fr'))
        message = {
            'fr': 'Le visiophone a refusé le mot de passe de connexion local. Vérifiez-le dans Reconfigurer ; il est distinct du code d’ouverture.',
            'en': 'The intercom rejected the local connection password. Check it in Reconfigure; it is separate from the opening code.',
            'es': 'El videoportero ha rechazado la contraseña de conexión local. Compruébela en Reconfigurar; es distinta del código de apertura.',
        }[language]
        return WebRTCError(code='auth_code_rejected', message=message)
    if reason == 'other_channel_busy':
        return WebRTCError(code='channel_busy', message=
            'Fermez les autres lecteurs et attendez la libération du flux avant de changer d’entrée.')
    return WebRTCError(code='stream_failed', message='Impossible de démarrer la vidéo WelcomeEye')


def _microphone_error_message(exc):
    if isinstance(exc, UnsupportedTalkFormat):
        return 'Format microphone annoncé par le visiophone non pris en charge'
    if isinstance(exc, TalkRefused):
        return 'Microphone refusé par le visiophone'
    if isinstance(exc, TimeoutError):
        return 'Le visiophone n’a pas confirmé le microphone à temps'
    if isinstance(exc, OSError):
        return 'Connexion au visiophone interrompue pendant l’activation du microphone'
    return 'Microphone indisponible ; consulter le diagnostic de l’intégration'


def _ice_configuration(camera):
    """Use the registered ICE servers returned by HA's public camera API."""
    source = "home_assistant"
    try:
        servers = camera.async_get_webrtc_client_configuration().configuration.ice_servers
    except (AttributeError, KeyError, RuntimeError):
        servers = []
        source = "home_assistant_default_fallback"

    if not servers:
        return RTCConfiguration(
            iceServers=[RTCIceServer(urls=_DEFAULT_STUN_URLS)]
        ), {
            "ice_server_source": source,
            "ice_server_count": 1,
            "stun_server_count": len(_DEFAULT_STUN_URLS),
            "turn_server_count": 0,
            "turn_available": False,
        }

    converted = []
    stun_count = 0
    turn_count = 0
    for server in servers:
        urls = getattr(server, "urls", [])
        if isinstance(urls, str):
            url_list = [urls]
        elif urls:
            url_list = list(urls)
        else:
            continue
        for url in url_list:
            value = str(url).lower()
            if value.startswith("stun:"):
                stun_count += 1
            elif value.startswith(("turn:", "turns:")):
                turn_count += 1
        converted.append(
            RTCIceServer(
                urls=urls,
                username=getattr(server, "username", None),
                credential=getattr(server, "credential", None),
            )
        )

    if not converted:
        converted = [RTCIceServer(urls=_DEFAULT_STUN_URLS)]
        stun_count = len(_DEFAULT_STUN_URLS)
        source = "home_assistant_default_fallback"

    return RTCConfiguration(iceServers=converted), {
        "ice_server_source": source,
        "ice_server_count": len(converted),
        "stun_server_count": stun_count,
        "turn_server_count": turn_count,
        "turn_available": turn_count > 0,
    }


def _candidate_metadata_from_sdp(sdp):
    """Return candidate types/protocols without retaining addresses or ports."""
    types = set()
    protocols = set()
    for raw_line in (sdp or "").splitlines():
        line = raw_line.strip()
        if not line.startswith("a=candidate:"):
            continue
        parts = line.split()
        if len(parts) > 2 and parts[2].lower() in ('udp', 'tcp'):
            protocols.add(parts[2].lower())
        try:
            index = parts.index("typ")
        except ValueError:
            continue
        if index + 1 < len(parts) and parts[index + 1].lower() in ('host', 'srflx', 'prflx', 'relay'):
            types.add(parts[index + 1].lower())
    return sorted(types), sorted(protocols)


class DeviceTrack(MediaStreamTrack):
    def __init__(self, kind):
        super().__init__()
        self.kind = kind
        self.queue = asyncio.Queue(maxsize=2 if kind == "video" else 10)

    def feed(self, frame):
        if self.readyState != "live":
            return False
        while self.queue.full():
            self.queue.get_nowait()
        self.queue.put_nowait(frame)
        return True

    async def recv(self):
        while True:
            if self.readyState != "live":
                raise MediaStreamError
            try:
                frame = await asyncio.wait_for(self.queue.get(), 15)
                break
            except TimeoutError:
                # A source gap must not irreversibly end the RTP sender. The
                # viewer still owns this track; stop() wakes it with a sentinel
                # and peer cleanup can cancel recv() without waiting for media.
                continue
        if frame is None:
            raise MediaStreamError
        if self.kind == "video":
            copy = av.VideoFrame.from_ndarray(
                frame.to_ndarray(format="yuv420p"), format="yuv420p"
            )
        else:
            copy = av.AudioFrame.from_ndarray(
                frame.to_ndarray(),
                format=frame.format.name,
                layout=frame.layout.name,
            )
            copy.sample_rate = frame.sample_rate
        copy.pts, copy.time_base = frame.pts, frame.time_base
        return copy

    def stop(self):
        super().stop()
        while not self.queue.empty():
            self.queue.get_nowait()
        self.queue.put_nowait(None)


@dataclass
class Viewer:
    pc: RTCPeerConnection
    lease: object = field(default_factory=object)
    tracks: dict = field(default_factory=dict)
    video_sender: object | None = None
    timeout: asyncio.Task | None = None
    jobs: set = field(default_factory=set)
    mic_generation: int = 0
    mic_enabled: bool = False
    mic_id: int | None = None
    control_channel: object | None = None


class WebRTCManager:
    def __init__(self, hub):
        self.hub = hub
        self.viewers = {}
        self.tasks = set()
        self.offers = set()
        self._session_closes = {}
        self.closed = False
        self._close_all_task = None
        hub._webrtc_manager = self
        hub.frame_listeners.add(self._frame)
        hub.close_listeners.add(self.close_all)

    async def outbound_video_stats(self):
        """Sample the existing video senders once for a diagnostics download."""
        viewers = [(key, viewer) for key, viewer in self.viewers.items()
                   if viewer.video_sender is not None]
        if self.closed or not viewers:
            return None

        async def sample(sender):
            try:
                async with asyncio.timeout(1):
                    report = await sender.getStats()
                return [row for row in report.values()
                        if row.type == 'outbound-rtp' and row.kind == 'video']
            except Exception:
                # A closing transport or an unavailable statistic must not
                # prevent downloading the rest of the integration diagnostics.
                return []

        reports = await asyncio.gather(*(sample(viewer.video_sender) for _, viewer in viewers))
        current = [rows for (key, viewer), rows in zip(viewers, reports)
                   if self.viewers.get(key) is viewer]
        if self.closed or not current:
            return None

        def total(field):
            # Incomplete totals are unknown. Zero means every sender reported
            # an actual counter. Emit only bounded integers, never report IDs.
            count = 0
            for rows in current:
                if not rows:
                    return None
                for row in rows:
                    value = getattr(row, field, None)
                    if type(value) is not int or value < 0:
                        return None
                    count = min(count + value, 2**31 - 1)
            return count

        return {'frames_encoded': total('framesEncoded'), 'frames_sent': total('framesSent')}

    def _diag(self, **values):
        self.hub.webrtc_diagnostics.update(values)
        self.hub.webrtc_diagnostics["active_viewers"] = len(self.viewers)
        self.hub.webrtc_diagnostics['viewer_states'] = [
            {'connection': v.pc.connectionState, 'ice': v.pc.iceConnectionState}
            for v in self.viewers.values()
        ]

    def _frame(self, kind, frame):
        for viewer in tuple(self.viewers.values()):
            if track := viewer.tracks.get(kind):
                if not track.feed(frame):
                    continue
                if kind in ('audio', 'video'):
                    counts = self.hub.webrtc_diagnostics.setdefault('downstream_frames_queued', {})
                    counts[kind] = counts.get(kind, 0) + 1

    async def offer(self, sdp, session_id, send_message, *, camera=None, allow_talk=False,
                    native_talk_allowed=None):
        allow_talk = allow_talk and self.hub.capabilities.talkback
        configuration, ice_diag = _ice_configuration(camera)
        self._diag(
            stage="offer_received",
            negotiation_ok=False,
            failed_at_stage=None,
            last_exception_type=None,
            requested_tracks=[],
            created_tracks=[],
            candidate_event=None,
            ice_connection_state=None,
            ice_gathering_state=None,
            signaling_state=None,
            local_candidate_types=[],
            local_candidate_protocols=[],
            remote_candidate_types=[],
            remote_candidate_protocols=[],
            **ice_diag,
        )
        previous_close = self._session_closes.get(session_id)
        if (self.closed or session_id in self.viewers or len(self.viewers) >= 4 or self.hub.stopped
                or (previous_close is not None and not previous_close.done())):
            self._diag(stage="rejected_busy")
            send_message(
                WebRTCError(
                    code="busy",
                    message="Nombre maximal de lecteurs atteint ou caméra arrêtée",
                )
            )
            return

        # Keep a completed close available to late stop acknowledgements until
        # this ID is reused. The replacement must own its own cleanup task.
        self._session_closes.pop(session_id, None)
        viewer = Viewer(RTCPeerConnection(configuration))
        self.viewers[session_id] = viewer

        def microphone_state(enabled, error=None):
            viewer.mic_enabled = enabled
            channel = viewer.control_channel
            if channel and channel.readyState == 'open':
                channel.send(json.dumps({'type': 'microphone', 'id': viewer.mic_id,
                                         'enabled': enabled, 'error': error}))

        def job(coro):
            task = asyncio.create_task(coro)
            viewer.jobs.add(task)
            def finished(task):
                viewer.jobs.discard(task)
                if not task.cancelled() and task.exception() is not None:
                    self._diag(microphone_error_type=type(task.exception()).__name__)
            task.add_done_callback(finished)

        native_track_seen = False

        async def discard_audio(track):
            """Drain aiortc's receiver queue until the track or viewer ends."""
            try:
                while self.viewers.get(session_id) is viewer:
                    await track.recv()
            except MediaStreamError:
                pass

        def received_audio():
            diag = self.hub.webrtc_diagnostics
            diag['inbound_audio_frames_received'] = diag.get('inbound_audio_frames_received', 0) + 1

        async def native_microphone(track):
            """The standard HA player reuses its sender when the user unmutes."""
            talk = self.hub.talkback
            def permitted():
                return self.viewers.get(session_id) is viewer and native_talk_allowed()

            def may_start():
                return permitted() and (talk.owner is None or talk.owner is viewer)

            try:
                # HA only supplies an outgoing audio track on a microphone gesture.
                frame = await track.recv()
                while frame is not None and may_start():
                    await talk.start(viewer)
                    while permitted() and talk.active and talk.owner is viewer:
                        received_audio()
                        talk.heartbeat(viewer)
                        await talk.feed(viewer, frame)
                        try:
                            async with asyncio.timeout(1.5):
                                frame = await track.recv()
                        except TimeoutError:
                            # replaceTrack(null) stops RTP without ending the receiver.
                            # Only a normal idle stop may resume; a hardware/session
                            # failure must never reopen talk automatically.
                            if not talk.active or talk.owner is not viewer or not permitted():
                                frame = None
                                break
                            await talk.stop(viewer)
                            if not talk.stopped_cleanly:
                                frame = None
                                break
                            frame = await _resumed_microphone_frame(track, frame.time, may_start)
                            break
                    else:
                        break
            except MediaStreamError:
                pass
            except Exception as exc:
                self._diag(microphone_error_type=type(exc).__name__)
            finally:
                await talk.stop(viewer)
            await discard_audio(track)

        @viewer.pc.on('track')
        def inbound(track):
            nonlocal native_track_seen
            if track.kind == 'audio':
                if native_talk_allowed is not None:
                    if native_track_seen or not allow_talk:
                        job(discard_audio(track))
                    else:
                        native_track_seen = True
                        job(native_microphone(track))
                    return
                async def consume():
                    try:
                        while self.viewers.get(session_id) is viewer:
                            frame = await track.recv()
                            if self.viewers.get(session_id) is not viewer:
                                break
                            received_audio()
                            if allow_talk:
                                await self.hub.talkback.feed(viewer, frame)
                    except MediaStreamError:
                        pass
                    finally:
                        if allow_talk:
                            await self.hub.talkback.stop(viewer)
                            microphone_state(False, 'Piste microphone interrompue')
                job(consume())

        @viewer.pc.on('datachannel')
        def data_channel(channel):
            if native_talk_allowed is not None or channel.label != 'welcomeeye-control' or viewer.control_channel is not None:
                return
            viewer.control_channel = channel
            @channel.on('close')
            def channel_closed():
                if allow_talk and self.viewers.get(session_id) is viewer:
                    self.hub.talkback.disable(viewer)
                    job(self.hub.talkback.stop(viewer))
            def reply(value):
                if channel.readyState == 'open':
                    channel.send(json.dumps(value))
            @channel.on('message')
            def command(raw):
                if (self.viewers.get(session_id) is not viewer or not allow_talk
                        or not isinstance(raw, str) or len(raw) > 256):
                    return
                try:
                    value = json.loads(raw)
                except (ValueError, TypeError):
                    return
                if not isinstance(value, dict):
                    return
                if value.get('type') == 'heartbeat':
                    self.hub.talkback.heartbeat(viewer)
                    return
                if value.get('type') != 'microphone' or type(value.get('enabled')) is not bool:
                    return
                if type(value.get('id')) is not int or not 0 <= value['id'] <= 2**53 - 1:
                    return
                viewer.mic_id = value['id']
                viewer.mic_generation += 1
                generation = viewer.mic_generation
                enabled = value['enabled']
                counter = 'microphone_start_requests' if enabled else 'microphone_stop_requests'
                diag = self.hub.webrtc_diagnostics
                diag[counter] = diag.get(counter, 0) + 1
                if not enabled:
                    self.hub.talkback.disable(viewer)
                async def apply():
                    if generation != viewer.mic_generation:
                        return
                    try:
                        if enabled:
                            await self.hub.talkback.start(viewer)
                            if generation != viewer.mic_generation:
                                await self.hub.talkback.stop(viewer)
                        else:
                            await self.hub.talkback.stop(viewer)
                        viewer.mic_enabled = (generation == viewer.mic_generation
                                              and self.hub.talkback.active
                                              and self.hub.talkback.owner is viewer)
                        reply({'type': 'microphone', 'id': value.get('id'),
                               'enabled': generation == viewer.mic_generation and self.hub.talkback.active
                               and self.hub.talkback.owner is viewer})
                    except Exception as exc:
                        self._diag(microphone_error_type=type(exc).__name__)
                        if generation == viewer.mic_generation:
                            viewer.mic_enabled = False
                        reply({'type': 'microphone', 'id': value.get('id'), 'enabled': False,
                               'error': _microphone_error_message(exc)})
                job(apply())

        if allow_talk:
            async def microphone_watchdog():
                while self.viewers.get(session_id) is viewer:
                    await asyncio.sleep(1)
                    talk = self.hub.talkback
                    if talk.owner is viewer and talk.active and time.monotonic() - talk.last_heartbeat > 3:
                        await talk.stop(viewer)
                    if viewer.mic_enabled and (talk.owner is not viewer or not talk.active):
                        await talk.stop(viewer)
                        microphone_state(False, 'Micro coupé : connexion audio interrompue')
            job(microphone_watchdog())
        self._diag(
            stage="peer_connection_created",
            connection_state=viewer.pc.connectionState,
            ice_connection_state=viewer.pc.iceConnectionState,
            ice_gathering_state=viewer.pc.iceGatheringState,
            signaling_state=viewer.pc.signalingState,
        )

        @viewer.pc.on("connectionstatechange")
        async def state_changed():
            if self.viewers.get(session_id) is not viewer:
                return
            state = viewer.pc.connectionState
            self._diag(
                connection_state=state,
                ice_connection_state=viewer.pc.iceConnectionState,
                signaling_state=viewer.pc.signalingState,
            )
            if state == "connected":
                self._diag(stage="connection_connected")
                if viewer.timeout:
                    viewer.timeout.cancel()
            elif state in ("failed", "closed"):
                self._diag(stage=f"connection_{state}")
                await self.close(session_id, expected=viewer)

        @viewer.pc.on("iceconnectionstatechange")
        async def ice_state_changed():
            if self.viewers.get(session_id) is viewer:
                self._diag(ice_connection_state=viewer.pc.iceConnectionState)

        @viewer.pc.on("icegatheringstatechange")
        async def ice_gathering_state_changed():
            if self.viewers.get(session_id) is viewer:
                self._diag(ice_gathering_state=viewer.pc.iceGatheringState)

        @viewer.pc.on("signalingstatechange")
        async def signaling_state_changed():
            if self.viewers.get(session_id) is viewer:
                self._diag(signaling_state=viewer.pc.signalingState)

        async def expire_unconnected():
            await asyncio.sleep(60)
            if self.viewers.get(session_id) is viewer and viewer.pc.connectionState != "connected":
                self._diag(
                    stage="connection_timeout",
                    connection_state=viewer.pc.connectionState,
                    ice_connection_state=viewer.pc.iceConnectionState,
                    ice_gathering_state=viewer.pc.iceGatheringState,
                    signaling_state=viewer.pc.signalingState,
                )
                await self.close(session_id, expected=viewer)

        viewer.timeout = asyncio.create_task(expire_unconnected())
        offer_task = asyncio.current_task()
        self.offers.add(offer_task)
        try:
            async with asyncio.timeout(50):
                self._diag(stage="setting_remote_description")
                await viewer.pc.setRemoteDescription(
                    RTCSessionDescription(sdp=sdp, type="offer")
                )
                if self.viewers.get(session_id) is not viewer:
                    return
                requested = [
                    f"{transceiver.kind}:{transceiver.direction}"
                    for transceiver in viewer.pc.getTransceivers()
                ]
                self._diag(
                    stage="remote_description_set",
                    requested_tracks=requested,
                    signaling_state=viewer.pc.signalingState,
                )

                for transceiver in viewer.pc.getTransceivers():
                    if (
                        transceiver.kind in ("video", "audio")
                        and transceiver.direction in ("recvonly", "sendrecv")
                        and (transceiver.kind != "audio" or self.hub.capabilities.downstream_audio)
                    ):
                        track = DeviceTrack(transceiver.kind)
                        viewer.tracks[transceiver.kind] = track
                        sender = viewer.pc.addTrack(track)
                        if transceiver.kind == 'video':
                            viewer.video_sender = sender
                created = sorted(viewer.tracks)
                self._diag(stage="tracks_created", created_tracks=created)
                protect_peer_ice(viewer.pc, self._ice_transactions_cancelled)
                remote_types, remote_protocols = _candidate_metadata_from_sdp(sdp)
                self._diag(remote_candidate_types=remote_types,
                           remote_candidate_protocols=remote_protocols)
                if not viewer.tracks:
                    raise ValueError("Offer does not request media")
                if self.viewers.get(session_id) is not viewer:
                    return

                self._diag(stage="acquiring_media")
                await self.hub.acquire(viewer.lease)
                self._diag(stage="media_acquired")
                if self.viewers.get(session_id) is not viewer:
                    await self.hub.release(viewer.lease)
                    return

                self._diag(stage="creating_answer")
                answer = await viewer.pc.createAnswer()
                if self.viewers.get(session_id) is not viewer:
                    return
                self._diag(stage="answer_created")
                await viewer.pc.setLocalDescription(answer)
                if self.viewers.get(session_id) is not viewer:
                    return
                local_types, local_protocols = _candidate_metadata_from_sdp(
                    viewer.pc.localDescription.sdp
                )
                self._diag(
                    stage="local_description_set",
                    ice_connection_state=viewer.pc.iceConnectionState,
                    ice_gathering_state=viewer.pc.iceGatheringState,
                    signaling_state=viewer.pc.signalingState,
                    local_candidate_types=local_types,
                    local_candidate_protocols=local_protocols,
                )
                send_message(WebRTCAnswer(answer=viewer.pc.localDescription.sdp))
                self._diag(stage="answer_sent", negotiation_ok=True)
        except asyncio.CancelledError:
            self._diag(stage="cancelled")
            await self.close(session_id, expected=viewer)
            raise
        except Exception as exc:
            if self.viewers.get(session_id) is not viewer:
                return
            failed_stage = self.hub.webrtc_diagnostics.get("stage")
            self._diag(
                stage="failed",
                failed_at_stage=failed_stage,
                last_exception_type=type(exc).__name__,
                connection_state=viewer.pc.connectionState,
                ice_connection_state=viewer.pc.iceConnectionState,
                ice_gathering_state=viewer.pc.iceGatheringState,
                signaling_state=viewer.pc.signalingState,
            )
            _LOGGER.warning(
                "Cannot start WelcomeEye WebRTC (%s at %s)",
                type(exc).__name__,
                failed_stage,
            )
            await self.close(session_id, expected=viewer)
            send_message(_stream_error(self.hub, exc))
        finally:
            self.offers.discard(offer_task)

    async def candidate(self, session_id, candidate):
        """Return whether the target viewer still owns the peer after delivery."""
        if not (viewer := self.viewers.get(session_id)):
            return False
        if candidate is None or not candidate.candidate:
            self._diag(candidate_event="end_of_candidates")
            await viewer.pc.addIceCandidate(None)
            return self.viewers.get(session_id) is viewer

        ice = candidate_from_sdp(candidate.candidate.removeprefix("candidate:"))
        ice.sdpMid = candidate.sdp_mid
        ice.sdpMLineIndex = candidate.sdp_m_line_index

        remote_types = set(
            self.hub.webrtc_diagnostics.get("remote_candidate_types", [])
        )
        remote_protocols = set(
            self.hub.webrtc_diagnostics.get("remote_candidate_protocols", [])
        )
        if ice.type in ('host', 'srflx', 'prflx', 'relay'):
            remote_types.add(str(ice.type).lower())
        if ice.protocol.lower() in ('udp', 'tcp'):
            remote_protocols.add(str(ice.protocol).lower())
        self._diag(
            candidate_event="candidate_received",
            remote_candidate_types=sorted(remote_types),
            remote_candidate_protocols=sorted(remote_protocols),
        )
        await viewer.pc.addIceCandidate(ice)
        return self.viewers.get(session_id) is viewer

    def schedule_close(self, session_id):
        viewer = self.viewers.get(session_id)
        if viewer is None:
            return
        task = asyncio.create_task(self.close(session_id, expected=viewer))
        self.tasks.add(task)
        task.add_done_callback(self._cleanup_done)

    def _ice_transactions_cancelled(self, count):
        self._diag(stun_transactions_cancelled=
                   self.hub.webrtc_diagnostics.get('stun_transactions_cancelled', 0) + count)

    def _cleanup_done(self, task):
        self.tasks.discard(task)
        if not task.cancelled() and (error := task.exception()) is not None:
            self._diag(cleanup_error_type=type(error).__name__)
            _LOGGER.warning('WelcomeEye WebRTC cleanup failed (%s)', type(error).__name__)

    async def close(self, session_id, *, expected=None):
        if expected is not None and self.viewers.get(session_id) is not expected:
            return
        if pending := self._session_closes.get(session_id):
            # An ICE callback may already have removed the viewer while its
            # microphone/media cleanup is still pending. Explicit stop must
            # join that cleanup before the card can select another channel.
            await asyncio.shield(pending)
            return
        if not (viewer := self.viewers.pop(session_id, None)):
            self._diag()
            return
        caller = asyncio.current_task()
        task = asyncio.create_task(self._close_viewer(viewer, caller))
        for old_id, old_task in tuple(self._session_closes.items()):
            if len(self._session_closes) < 64:
                break
            if old_task.done():
                self._session_closes.pop(old_id, None)
        self._session_closes[session_id] = task
        self.tasks.add(task)
        task.add_done_callback(self._cleanup_done)
        # Cancellation of an HA callback must not abandon lease/PC cleanup.
        await asyncio.shield(task)

    async def _close_viewer(self, viewer, caller):
        errors = []
        async def attempt(stage, callback):
            self._diag(cleanup_stage=stage)
            try:
                result = callback()
                if result is not None:
                    await result
            except Exception as exc:
                errors.append(exc)
                self._diag(cleanup_error_type=type(exc).__name__, cleanup_failed_stage=stage)

        self._diag(cleanup_error_type=None, cleanup_failed_stage=None)
        if self.hub.capabilities.talkback:
            await attempt('microphone_disable', lambda: self.hub.talkback.disable(viewer))
        for task in tuple(viewer.jobs):
            task.cancel()
        if viewer.jobs:
            await asyncio.gather(*tuple(viewer.jobs), return_exceptions=True)
        if self.hub.capabilities.talkback:
            await attempt('microphone_stop', lambda: self.hub.talkback.stop(viewer))
        if viewer.timeout and viewer.timeout is not caller:
            viewer.timeout.cancel()
            await asyncio.gather(viewer.timeout, return_exceptions=True)
        for track in viewer.tracks.values():
            await attempt('track_stop', track.stop)
        await attempt('media_release', lambda: self.hub.release(viewer.lease, reason='webrtc_release'))
        await attempt('peer_connection_close', lambda: asyncio.wait_for(viewer.pc.close(), 10))
        self._diag(cleanup_stage='failed' if errors else 'closed',
                   connection_state=viewer.pc.connectionState,
                   ice_connection_state=viewer.pc.iceConnectionState,
                   ice_gathering_state=viewer.pc.iceGatheringState,
                   signaling_state=viewer.pc.signalingState)
        if len(errors) == 1:
            raise errors[0]
        if errors:
            raise ExceptionGroup('WebRTC viewer cleanup failed', errors)

    async def close_all(self):
        if self._close_all_task is None:
            self._close_all_task = asyncio.create_task(self._close_all())
        await asyncio.shield(self._close_all_task)

    async def _close_all(self):
        self.closed = True
        if self.hub._webrtc_manager is self:
            self.hub._webrtc_manager = None
        self.hub.frame_listeners.discard(self._frame)
        self.hub.close_listeners.discard(self.close_all)
        offers = tuple(t for t in self.offers if t is not asyncio.current_task())
        for task in offers:
            task.cancel()
        if offers:
            await asyncio.gather(*offers, return_exceptions=True)
        results = await asyncio.gather(
            *(self.close(key) for key in tuple(self.viewers)), return_exceptions=True
        )
        if self.tasks:
            results.extend(await asyncio.gather(*tuple(self.tasks), return_exceptions=True))
        errors = [r for r in results if isinstance(r, Exception)]
        if errors:
            raise ExceptionGroup('WebRTC cleanup failed', errors)
