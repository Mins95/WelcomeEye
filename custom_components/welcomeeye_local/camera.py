from homeassistant.components.camera import Camera, CameraEntityFeature
from homeassistant.core import callback

from .capabilities import ProtocolFamily
from .entity import WelcomeEyeEntity
from .photo_settings import PASSIVE_CAMERA_PREVIEWS
from .rtc import WebRTCManager
from .snapshot import capture_fresh_image, recent_camera_preview
from .localization import configured_language
from .local_stream import LocalVideoStream


async def async_setup_entry(hass, entry, async_add_entities):
    if entry.runtime_data.capabilities.camera:
        caps = entry.runtime_data.capabilities
        camera = WelcomeEyeConnect3Camera if (caps.connect3_read or caps.r002_qv_read) else WelcomeEyeCamera
        entities = [camera(entry.runtime_data)]
        if (getattr(entry.runtime_data, 'supports_multichannel_player', False)
                and (channel2 := getattr(entry.runtime_data, 'channel2', None)) is not None):
            entities.append(WelcomeEyeConnect3Channel2Camera(channel2))
        async_add_entities(entities)


class WelcomeEyeCamera(WelcomeEyeEntity, Camera):
    _attr_supported_features = CameraEntityFeature.STREAM
    _attr_brand = 'Philips'
    _attr_use_stream_for_stills = False
    _rtc_class = WebRTCManager
    _welcomeeye_channel = 1

    def __init__(self, hub):
        Camera.__init__(self)
        # The primary camera uses the device name. HA translates secondary camera names.
        if self._welcomeeye_channel == 1:
            self._attr_name = None
        # Beta 9 deliberately lets Home Assistant consume stream_source() through
        # its Stream/HLS path. Real enterprise-Wi-Fi testing showed that the same
        # media succeeds over HTTP while native WebRTC remains stuck in ICE
        # checking when UDP traversal is blocked and no TURN relay is available.
        # Keep the WebRTC implementation intact below so it can be re-enabled once
        # an automatic transport-selection path is proven without regressing HLS.
        self._supports_native_async_webrtc = False
        WelcomeEyeEntity.__init__(self, hub, 'camera')
        self.rtc = self._rtc_class(hub)
        self._stream_removed = False

    @property
    def available(self):
        return not self.hub.stopped

    @property
    def extra_state_attributes(self):
        attributes = {
              'welcomeeye_player': True,
              'welcomeeye_language': configured_language(getattr(self.hub.entry, 'data', {})),
            'welcomeeye_capabilities': self.hub.capabilities.as_dict(),
            'ring_image_capture_entity_id': self.hub.ring_image_capture_entity_id,
        }
        parent = getattr(self.hub, 'parent', self.hub)
        if getattr(parent, 'supports_multichannel_player', False):
            attributes.update(welcomeeye_channel=self._welcomeeye_channel,
                welcomeeye_multichannel_available=getattr(parent, 'channel2', None) is not None)
        return attributes

    @property
    def frame_interval(self):
        return 0.5

    async def async_camera_image(self, width=None, height=None):
        if not self.available:
            return None
        if (self.hub.entry.data.get(PASSIVE_CAMERA_PREVIEWS) is True
                and self.hub.protocol_family == ProtocolFamily.LEGACY):
            return recent_camera_preview(self.hub)
        return await self._default_camera_image()

    async def _default_camera_image(self):
        return await capture_fresh_image(self.hub)

    async def async_capture_snapshot(self, save_to_media=True):
        """Explicit user capture, separate from the last visitor image."""
        if not self.hub.capabilities.manual_snapshot:
            from homeassistant.exceptions import HomeAssistantError
            raise HomeAssistantError('Snapshot unavailable for this device')
        return await self.hub.manual_snapshot.capture(save_to_media=save_to_media)

    async def stream_source(self):
        if not self.available or self._stream_removed:
            return None
        # Keep the established MPEG-TS/HLS path for the primary LT camera.
        if url := getattr(self.hub, 'url', None):
            return url
        # HomeKit Bridge needs an FFmpeg input even when native WebRTC is
        # available. Obtaining this URL never acquires an intercom session.
        stream = getattr(self.hub, '_local_video_stream', None)
        if stream is None:
            stream = self.hub._local_video_stream = LocalVideoStream(self.hub)
            self.hub.close_listeners.add(self._close_local_stream)
        return await stream.source()

    async def async_create_stream(self):
        if self._stream_removed:
            return None
        stream = await super().async_create_stream()
        if self._stream_removed and stream is not None:
            # Removal can run while HA is obtaining the loopback source URL.
            if self.stream is stream:
                self.stream = None
                await stream.stop()
            return None
        return stream

    async def _close_local_stream(self):
        stream = getattr(self.hub, '_local_video_stream', None)
        if stream is not None:
            if getattr(self.hub, 'parent', self.hub).stopped:
                try:
                    await stream.close()
                finally:
                    if getattr(self.hub, '_local_video_stream', None) is stream:
                        self.hub._local_video_stream = None
                    self.hub.close_listeners.discard(self._close_local_stream)
            else:
                # A second-channel close may just be a deliberate source switch.
                await stream.close_clients()

    async def async_handle_async_webrtc_offer(self, offer_sdp, session_id, send_message):
        await self.rtc.offer(offer_sdp, session_id, send_message, camera=self)

    async def async_on_webrtc_candidate(self, session_id, candidate):
        await self.rtc.candidate(session_id, candidate)

    def close_webrtc_session(self, session_id):
        self.rtc.schedule_close(session_id)

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Preserve active viewers and the local stream across a registry rename."""
        # This class owns a remove hook, so it must explicitly opt in as well as
        # WelcomeEyeEntity. Streams and RTC sessions are keyed by hub/session ID.
        super().async_entity_id_changed(old_entity_id)

    async def async_will_remove_from_hass(self):
        self._stream_removed = True
        try:
            try:
                stream = getattr(self.hub, '_local_video_stream', None)
                try:
                    if (hls := getattr(self, 'stream', None)) is not None:
                        self.stream = None
                        await hls.stop()
                finally:
                    if stream is not None:
                        await stream.close()
            finally:
                await self.rtc.close_all()
        finally:
            if getattr(self.hub, '_local_video_stream', None) is stream:
                self.hub._local_video_stream = None
            self.hub.close_listeners.discard(self._close_local_stream)
            self.hub.frame_listeners.discard(self.rtc._frame)
            self.hub.close_listeners.discard(self.rtc.close_all)
            await super().async_will_remove_from_hass()


class WelcomeEyeConnect3Camera(WelcomeEyeCamera):
    """A QV video source. Still-image polling never opens a session."""

    _welcomeeye_channel = 1

    def __init__(self, hub):
        super().__init__(hub)
        self._supports_native_async_webrtc = True
        self._native_talk = False
        if self._welcomeeye_channel == 1 and hub.capabilities.talkback:
            try:
                from homeassistant.components.camera import CameraEntityCapabilities
            except ImportError:
                pass  # Older HA versions have a receive-only camera player.
            else:
                self._attr_camera_entity_capabilities = CameraEntityCapabilities(two_way_audio=True)
                self._native_talk = True

    async def async_handle_async_webrtc_offer(self, offer_sdp, session_id, send_message):
        if not self._native_talk:
            await super().async_handle_async_webrtc_offer(offer_sdp, session_id, send_message)
            return
        from homeassistant.auth.permissions.const import POLICY_CONTROL
        from homeassistant.components.websocket_api import current_connection

        connection = current_connection.get()

        def can_control():
            return bool(connection and connection.user and connection.user.is_active
                        and not self._stream_removed and not self.hub.stopped
                        and self.camera_capabilities.two_way_audio
                        and connection.user.permissions.check_entity(self.entity_id, POLICY_CONTROL))

        await self.rtc.offer(offer_sdp, session_id, send_message, camera=self,
                             allow_talk=can_control(), native_talk_allowed=can_control)

    @property
    def extra_state_attributes(self):
        return {**super().extra_state_attributes,
            'welcomeeye_snapshot_requires_live': self.hub.capabilities.manual_snapshot}

    async def _default_camera_image(self):
        if (live := getattr(self.hub, 'live', None)) is not None:
            return await live.preview_image()
        return self.hub.image


class WelcomeEyeConnect3Channel2Camera(WelcomeEyeConnect3Camera):
    """The second outdoor source on the same configured QV device."""

    # Keep the translation key and registry unique ID from beta.8.
    _attr_translation_key = 'channel_2_trial'
    _attr_icon = 'mdi:camera-switch'
    _welcomeeye_channel = 2

    def __init__(self, hub):
        super().__init__(hub)
        self._attr_unique_id = f'{hub.entry.unique_id}_camera_channel_2'
