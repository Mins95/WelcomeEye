"""Verify the card signaling commands and real RTP video with two loopback peers.

Run with Home Assistant Core and the integration's media dependencies installed:
    python tools/verify_player_trickle_runtime.py
"""
import asyncio
from importlib.metadata import version
from pathlib import Path
import sys
import tempfile
from time import monotonic
from types import SimpleNamespace
from unittest.mock import patch

from aiortc import RTCConfiguration, RTCPeerConnection, RTCSessionDescription, VideoStreamTrack
from aiortc.sdp import candidate_from_sdp
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components.camera.const import DATA_COMPONENT
from homeassistant.core import HomeAssistant

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from custom_components.welcomeeye_local import player, rtc

ENTITY = 'camera.loopback'


class SyntheticHub:
    def __init__(self):
        self.entry = SimpleNamespace(domain='welcomeeye_local')
        self.capabilities = SimpleNamespace(talkback=False, downstream_audio=False)
        self.stopped = False
        self.webrtc_diagnostics = {}
        self.frame_listeners = set()
        self.close_listeners = set()
        self.leases = set()
        self.producer = None

    async def acquire(self, lease):
        self.leases.add(lease)
        self.producer = asyncio.create_task(self.feed_video())

    async def feed_video(self):
        source = VideoStreamTrack()
        try:
            while True:
                frame = await source.recv()
                for listener in self.frame_listeners:
                    listener('video', frame)
        finally:
            source.stop()

    async def release(self, lease, *, reason):
        self.leases.remove(lease)
        self.producer.cancel()
        await asyncio.gather(self.producer, return_exceptions=True)
        self.producer = None


async def verify(hass, *, apply_answer_first):
    hub = SyntheticHub()
    manager = rtc.WebRTCManager(hub)
    camera = SimpleNamespace(hub=hub, rtc=manager, is_on=True)
    hass.data[DATA_COMPONENT] = SimpleNamespace(get_entity={ENTITY: camera}.get)
    permissions = SimpleNamespace(check_entity=lambda entity, policy: entity == ENTITY and policy == POLICY_READ)
    events, results, errors = [], {}, []
    connection = SimpleNamespace(
        user=SimpleNamespace(permissions=permissions), subscriptions={},
        send_result=lambda request, result=None: results.update({request: result}),
        send_event=lambda request, event: events.append(event),
        send_error=lambda request, code, message: errors.append((request, code, message)))

    async def dispatch(handler, request, **fields):
        message = handler._ws_schema({'type': handler._ws_command, 'entity_id': ENTITY,
                                      'id': request, **fields})
        handler(hass, connection, message)
        await hass.async_block_till_done(wait_background_tasks=True)
        assert not errors, errors
        assert request in results, request

    # Disable all STUN/TURN services and bind ICE gathering to loopback on both peers.
    config = RTCConfiguration(iceServers=[])
    peer = RTCPeerConnection(config)
    with patch('aioice.ice.get_host_addresses', return_value=['127.0.0.1']), patch.object(
            rtc, '_ice_configuration', return_value=(config, {})):
        try:
            receiver = peer.addTransceiver('video', direction='recvonly').receiver
            offer = await peer.createOffer()
            assert 'a=candidate:' not in offer.sdp and 'a=end-of-candidates' not in offer.sdp
            await peer.setLocalDescription(offer)
            lines = peer.localDescription.sdp.splitlines()
            (line,) = [row[2:] for row in lines if row.startswith('a=candidate:')]
            (mid,) = [row.removeprefix('a=mid:') for row in lines if row.startswith('a=mid:')]
            candidate = candidate_from_sdp(line.removeprefix('candidate:'))
            assert candidate.ip == '127.0.0.1' and candidate.type == 'host'

            started = monotonic()
            await dispatch(player.player_offer, 1, offer=offer.sdp)
            answered = monotonic()
            assert [event['type'] for event in events] == ['session', 'answer'], events
            session = events[0]['session_id']
            answer = RTCSessionDescription(sdp=events[1]['answer'], type='answer')
            viewer = manager.viewers[session]
            transport = viewer.pc.getTransceivers()[0].sender.transport.transport
            assert not transport.getRemoteCandidates()

            await asyncio.sleep(.15)
            if apply_answer_first:
                # The card applies the answer before flushing its queued candidates.
                await peer.setRemoteDescription(answer)
            # The other run withholds the answer at the client so peer-reflexive
            # checks cannot supply the server with an address before signaling.
            late_ms = round(1000 * (monotonic() - answered))
            await dispatch(player.player_candidate, 2, session_id=session,
                           candidate={'candidate': line, 'sdpMid': mid, 'sdpMLineIndex': 0})
            remotes = transport.getRemoteCandidates()
            assert any((remote.ip, remote.port) == (candidate.ip, candidate.port) for remote in remotes)
            if not apply_answer_first:
                assert len(remotes) == 1 and remotes[0].type == 'host'
            await dispatch(player.player_candidate, 3, session_id=session, candidate=None)
            if not apply_answer_first:
                await peer.setRemoteDescription(answer)
            frames = []
            for _ in range(3):
                frame = await receiver.track.recv()
                if not frames:
                    first_frame_ms = round(1000 * (monotonic() - started))
                assert (frame.width, frame.height) == (640, 480)
                frames.append(frame.pts)
            assert frames[0] < frames[1] < frames[2]
            assert peer.connectionState == viewer.pc.connectionState == 'connected'
            await dispatch(player.player_stop, 4, session_id=session)
            assert results[4] == {'stopped': True}
            connection.subscriptions.pop(1)()
            assert viewer.pc.connectionState == 'closed' and not manager.viewers
            assert not hub.leases and hub.producer is None
            order = 'answer_then_candidate' if apply_answer_first else 'candidate_before_peer_checks'
            print(f'TRICKLE_LOOPBACK_OK order={order} core={version("homeassistant")} '
                  f'aiortc={version("aiortc")} aioice={version("aioice")} '
                  f'offer_candidates=0 late_host_candidates=1 after_answer_ms={late_ms} '
                  f'first_frame_ms={first_frame_ms} frames={len(frames)} dimensions=640x480 '
                  'viewers_after_stop=0 leases_after_stop=0', flush=True)
        finally:
            await peer.close()
            await manager.close_all()


async def main():
    with tempfile.TemporaryDirectory() as temporary:
        hass = HomeAssistant(temporary)
        try:
            for apply_answer_first in (True, False):
                async with asyncio.timeout(30):
                    await verify(hass, apply_answer_first=apply_answer_first)
        finally:
            await hass.async_stop(force=True)


if __name__ == '__main__':
    asyncio.run(main())
