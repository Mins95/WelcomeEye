"""Authenticated HA signaling and bundled intercom card registration."""
import asyncio
from pathlib import Path
import uuid

import voluptuous as vol
from webrtc_models import RTCIceCandidateInit
from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.components import frontend, websocket_api
from homeassistant.components.camera.helper import get_camera_from_entity_id
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import config_validation as cv

from .card_resource import CARD_PATH, LOADER_PATH, async_register_card_resource, get_asset_urls
from .const import DOMAIN
from .localization import configured_language
from .photo_files import PhotoError
from .photo_library import manager as photo_manager


_MAX_PLAYER_CANDIDATES = 256


def _parse_player_candidate(value):
    """Validate a browser RTCIceCandidateInit without including its contents in errors."""
    if value is None:
        return None  # All of the browser's ICE transports have finished gathering.
    if not isinstance(value, dict) or value.keys() - {'candidate', 'sdpMid', 'sdpMLineIndex', 'usernameFragment'}:
        raise ValueError('Invalid ICE candidate object')
    line = value.get('candidate')
    mid = value.get('sdpMid')
    index = value.get('sdpMLineIndex')
    fragment = value.get('usernameFragment')
    if not isinstance(line, str) or len(line) > 4096 or '\n' in line or '\r' in line:
        raise ValueError('Invalid ICE candidate line')
    if mid is not None and (not isinstance(mid, str) or not 1 <= len(mid) <= 256):
        raise ValueError('Invalid ICE media identifier')
    if index is not None and (type(index) is not int or not 0 <= index <= 65535):
        raise ValueError('Invalid ICE media index')
    if fragment is not None and (not isinstance(fragment, str) or len(fragment) > 256):
        raise ValueError('Invalid ICE username fragment')
    if line and (not line.startswith('candidate:') or (mid is None and index is None)):
        raise ValueError('ICE candidate lacks a valid prefix or media target')
    return RTCIceCandidateInit(line, sdp_mid=mid, sdp_m_line_index=index)


def _owned_subscription(connection, msg):
    for subscription in connection.subscriptions.values():
        state = getattr(subscription, 'welcomeeye_session', None)
        if state and state['session_id'] == msg['session_id'] and state['entity_id'] == msg['entity_id']:
            return subscription
    return None


def _photo_entities(hass, connection, camera):
    """Only this camera channel's existing image entities, with read permission."""
    suffix = '_channel_2' if getattr(camera, '_welcomeeye_channel', 1) == 2 else ''
    registry = er.async_get(hass)
    result = {}
    for kind, key in (('ring', 'last_ring'), ('manual', 'last_snapshot')):
        entity_id = registry.async_get_entity_id('image', DOMAIN,
            f'{camera.hub.entry.unique_id}_{key}{suffix}')
        if entity_id and connection.user.permissions.check_entity(entity_id, POLICY_READ):
            result[kind] = entity_id
    return result


@websocket_api.websocket_command({vol.Required('type'): 'welcomeeye_local/player_photos',
                                 vol.Required('entity_id'): cv.entity_id})
@websocket_api.async_response
async def player_photos(hass, connection, msg):
    """Read bounded saved history only: never acquire camera media or capture."""
    camera = camera_for(hass, connection, msg['entity_id'])
    if camera is None:
        connection.send_error(msg['id'], 'unauthorized', 'Camera unavailable')
        return
    kinds = _photo_entities(hass, connection, camera)
    admin = getattr(connection.user, 'is_admin', False)
    if not admin and not kinds:
        connection.send_error(msg['id'], 'unauthorized', 'Photo access not permitted')
        return
    channel = getattr(camera, '_welcomeeye_channel', 1)
    try:
        async with asyncio.timeout(10):
            photos = await photo_manager(hass).library(camera.hub.entry.entry_id).list()
        # Recheck after disk I/O in case the entry or permissions changed.
        if camera_for(hass, connection, msg['entity_id']) is not camera:
            connection.send_error(msg['id'], 'unauthorized', 'Camera unavailable')
            return
        kinds = _photo_entities(hass, connection, camera)
        admin = getattr(connection.user, 'is_admin', False)
        items = []
        for photo in photos:
            value = photo.public()
            kind = 'ring' if '_ring_' in photo.name else 'manual' if '_manual' in photo.name else None
            if value['channel'] == channel and (admin or kind in kinds):
                items.append(value)
                if len(items) == 13:
                    break
        connection.send_result(msg['id'], {'photos': items[:12], 'more': len(items) > 12,
            'channel': channel})
    except (PhotoError, OSError, TimeoutError):
        connection.send_error(msg['id'], 'photo_history_unavailable', 'Saved photos unavailable')


def _channel_cameras(hass, connection, camera):
    """Resolve exact camera identities only on explicitly supported parent hubs."""
    channel = getattr(camera, '_welcomeeye_channel', None)
    if channel not in (1, 2):
        return [], camera
    hub = camera.hub
    parent = getattr(hub, 'parent', hub)
    if getattr(parent, 'supports_multichannel_player', False) is not True:
        return [], camera
    registry = er.async_get(hass)
    confirmed = getattr(parent, 'confirmed_media_channels', frozenset())
    channels = []
    primary = None
    for number, suffix in ((1, 'camera'), (2, 'camera_channel_2')):
        entity_id = registry.async_get_entity_id('camera', DOMAIN, f'{hub.entry.unique_id}_{suffix}')
        if not entity_id:
            continue
        candidate = camera_for(hass, connection, entity_id)
        if candidate is None or candidate.hub.entry.entry_id != hub.entry.entry_id:
            continue
        if getattr(candidate.hub, 'parent', candidate.hub) is not parent:
            continue
        if getattr(candidate, '_welcomeeye_channel', None) != number:
            continue
        if number == 1:
            primary = candidate
        channels.append({'channel': number, 'entity_id': entity_id,
                         'label': f'Entrée {number}', 'confirmed': number in confirmed})
    return channels, primary


def camera_for(hass, connection, entity_id):
    if connection.user is None or not connection.user.permissions.check_entity(entity_id, POLICY_READ):
        return None
    try:
        camera = get_camera_from_entity_id(hass, entity_id)
    except HomeAssistantError:
        return None
    if getattr(getattr(camera, 'hub', None), 'entry', None) is None:
        return None
    if camera.hub.entry.domain != DOMAIN:
        return None
    return camera


@websocket_api.websocket_command({vol.Required('type'): 'welcomeeye_local/player_config',
                                 vol.Required('entity_id'): cv.entity_id})
@websocket_api.async_response
async def player_config(hass, connection, msg):
    camera = camera_for(hass, connection, msg['entity_id'])
    if camera is None:
        connection.send_error(msg['id'], 'unauthorized', 'Caméra inaccessible')
        return
    registry = er.async_get(hass)
    channels, primary = _channel_cameras(hass, connection, camera)
    # An output has its own HA permission and fixed target; viewing channel 2
    # never changes its owning device or requires access to channel 1's image.
    control_hub = getattr(camera.hub, 'parent', camera.hub)
    buttons = {}
    outputs = {}
    for name, output in (('strike', 1), ('gate', 2)):
        entity_id = registry.async_get_entity_id('button', DOMAIN,
                                                f'{camera.hub.entry.unique_id}_open_output_{output}')
        buttons[name] = entity_id if (getattr(control_hub.capabilities, name) and entity_id
            and control_hub.control.target_enabled(f'{name}_1')
            and connection.user.permissions.check_entity(entity_id, POLICY_CONTROL)) else None
        if buttons[name]:
            outputs[f'{name}_1'] = {'entity_id': entity_id, 'channel': 1,
                                    'output': output, 'validation_status': 'existing'}
    if callable(getattr(control_hub.control, 'target_enabled', None)):
        # A secondary command is a separate explicit target. The camera's
        # ordinary capabilities never authorize an inferred secondary output.
        for name, output in (('strike', 1), ('gate', 2)):
            target = f'{name}_2'
            if not control_hub.control.target_enabled(target):
                continue
            entity_id = registry.async_get_entity_id('button', DOMAIN,
                f'{camera.hub.entry.unique_id}_open_channel_2_output_{output}')
            if entity_id and connection.user.permissions.check_entity(entity_id, POLICY_CONTROL):
                outputs[target] = {'entity_id': entity_id, 'channel': 2,
                                   'output': output, 'validation_status': 'hardware_pending'}
    config = camera.async_get_webrtc_client_configuration().to_frontend_dict()
    connection.send_result(msg['id'], {**config, 'buttons': buttons, 'outputs': outputs,
        'channels': channels, 'images': _photo_entities(hass, connection, camera),
        'photo_history_supported': True,
        'language': configured_language(getattr(camera.hub.entry, 'data', {})),
        'primary_entity_id': primary.entity_id if primary is not None else None,
        'buttons_channel': 1 if channels else None, 'stop_supported': True, 'trickle_ice': True,
        'microphone_allowed': camera.hub.capabilities.talkback and connection.user.permissions.check_entity(msg['entity_id'], POLICY_CONTROL)})


@websocket_api.websocket_command({vol.Required('type'): 'welcomeeye_local/player_offer',
                                 vol.Required('entity_id'): cv.entity_id,
                                 vol.Required('offer'): vol.All(str, vol.Length(max=131072))})
@websocket_api.async_response
async def player_offer(hass, connection, msg):
    camera = camera_for(hass, connection, msg['entity_id'])
    if camera is None:
        connection.send_error(msg['id'], 'unauthorized', 'Caméra inaccessible')
        return
    session_id = uuid.uuid4().hex
    state = {'entity_id': msg['entity_id'], 'camera': camera, 'session_id': session_id, 'offer_id': msg['id'],
             'offer_task': None, 'cleanup_task': None, 'answered': False,
             'candidate_lock': asyncio.Lock(), 'candidate_count': 0, 'end_requested': False}
    async def cleanup():
        task = state['offer_task']
        if task is not None and not task.done():
            task.cancel()
        if task is not None:
            await asyncio.gather(task, return_exceptions=True)
        await camera.rtc.close(session_id)
    def start_cleanup():
        if state['cleanup_task'] is None:
            state['cleanup_task'] = asyncio.create_task(cleanup())
            state['cleanup_task'].add_done_callback(
                lambda task: task.exception() if not task.cancelled() else None)
        return state['cleanup_task']
    @callback
    def close():
        start_cleanup()
    close.welcomeeye_session = state
    close.welcomeeye_stop = start_cleanup
    connection.subscriptions[msg['id']] = close
    connection.send_result(msg['id'])
    connection.send_event(msg['id'], {'type': 'session', 'session_id': session_id})
    @callback
    def send(message):
        if connection.subscriptions.get(msg['id']) is close and state['cleanup_task'] is None:
            event = message.as_dict()
            if event['type'] == 'answer':
                state['answered'] = True
            connection.send_event(msg['id'], event)
    task = state['offer_task'] = asyncio.create_task(camera.rtc.offer(msg['offer'], session_id, send, camera=camera,
        allow_talk=camera.hub.capabilities.talkback and connection.user.permissions.check_entity(msg['entity_id'], POLICY_CONTROL)))
    try:
        await task
    except asyncio.CancelledError:
        close()


@websocket_api.websocket_command({vol.Required('type'): 'welcomeeye_local/player_candidate',
                                 vol.Required('entity_id'): cv.entity_id,
                                 vol.Required('session_id'): vol.All(str, vol.Length(min=32, max=32)),
                                 vol.Required('candidate'): object})
@websocket_api.async_response
async def player_candidate(hass, connection, msg):
    """Deliver candidates only to the answered viewer on the originating socket."""
    subscription = _owned_subscription(connection, msg)
    if subscription is None:
        connection.send_error(msg['id'], 'unauthorized', 'Session unavailable')
        return
    state = subscription.welcomeeye_session
    camera = state['camera']
    if camera_for(hass, connection, msg['entity_id']) is not camera:
        connection.send_error(msg['id'], 'unauthorized', 'Camera unavailable')
        return
    if not state['answered'] or state['cleanup_task'] is not None or state['end_requested']:
        connection.send_error(msg['id'], 'session_unavailable', 'Session unavailable')
        return
    # HA humanizes schema exceptions with the input value. Keep the candidate
    # payload out of those errors and return a bounded, generic response here.
    try:
        candidate = _parse_player_candidate(msg['candidate'])
    except ValueError:
        connection.send_error(msg['id'], 'invalid_candidate', 'Invalid ICE candidate')
        return
    if candidate is None:
        state['end_requested'] = True  # Reserve a slot for the single global end marker.
    elif state['candidate_count'] < _MAX_PLAYER_CANDIDATES:
        state['candidate_count'] += 1  # Bound concurrent requests as well as completed ones.
    else:
        connection.send_error(msg['id'], 'candidate_limit', 'Too many ICE messages')
        return
    async with state['candidate_lock']:
        if (state['cleanup_task'] is not None
                or connection.subscriptions.get(state['offer_id']) is not subscription
                or camera_for(hass, connection, msg['entity_id']) is not camera):
            connection.send_error(msg['id'], 'session_unavailable', 'Session unavailable')
            return
        # An empty candidate object ends just one transport. aiortc's None
        # ends all transports, so only forward the browser's final null.
        if candidate is None or candidate.candidate:
            try:
                active = await camera.rtc.candidate(state['session_id'], candidate)
            except Exception:
                connection.send_error(msg['id'], 'invalid_candidate', 'ICE candidate rejected')
                return
            if not active or state['cleanup_task'] is not None:
                connection.send_error(msg['id'], 'session_unavailable', 'Session unavailable')
                return
        connection.send_result(msg['id'])


@websocket_api.websocket_command({vol.Required('type'): 'welcomeeye_local/player_stop',
                                 vol.Required('entity_id'): cv.entity_id,
                                 vol.Required('session_id'): vol.All(str, vol.Length(min=32, max=32))})
@websocket_api.async_response
async def player_stop(hass, connection, msg):
    """Acknowledge release only for this WebSocket's own requested viewer."""
    if camera_for(hass, connection, msg['entity_id']) is None:
        connection.send_error(msg['id'], 'unauthorized', 'Caméra inaccessible')
        return
    if (close := _owned_subscription(connection, msg)) is None:
        connection.send_error(msg['id'], 'unauthorized', 'Cette session ne vous appartient pas')
        return
    try:
        async with asyncio.timeout(30):
            await asyncio.shield(close.welcomeeye_stop())
    except (Exception, asyncio.CancelledError):
        connection.send_error(msg['id'], 'cleanup_failed', 'Fermeture du lecteur non confirmée')
    else:
        connection.send_result(msg['id'], {'stopped': True})


async def async_setup_player(hass):
    card_url, loader_url = await hass.async_add_executor_job(get_asset_urls)
    assets = Path(__file__).parent / 'frontend'
    await hass.http.async_register_static_paths([
        StaticPathConfig(CARD_PATH, str(assets / 'welcomeeye-card.js'), False),
        StaticPathConfig(LOADER_PATH, str(assets / 'welcomeeye-loader.js'), False),
    ])
    # The independent loader can recover a failed/cached Lovelace module import.
    # Register it before storage I/O so an open browser need not wait for it.
    frontend.add_extra_js_url(hass, loader_url)
    websocket_api.async_register_command(hass, player_config)
    websocket_api.async_register_command(hass, player_photos)
    websocket_api.async_register_command(hass, player_offer)
    websocket_api.async_register_command(hass, player_candidate)
    websocket_api.async_register_command(hass, player_stop)
    await async_register_card_resource(hass, card_url)
