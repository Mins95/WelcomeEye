"""Opt-in LT/FCM doorbell for V1 only; never owns a device/media connection.

Registration is an independent installation, not the phone's token. The APK
documents the vendor wire format, but delivery/coexistence still need a real
V1 trial. Secrets live in HA private storage, never in diagnostics or events.
"""
from __future__ import annotations

import asyncio
from collections import deque
from copy import deepcopy
import hashlib
import json
import time
import uuid

from .capabilities import DeviceVariant, variant_for
from .cloud_retry import MAX_RETRY_AFTER, RETRY_AFTER_TOO_LONG, fcm_retry_failure
from .snapshot import _finish_task
from .v1_cloud_protocol import (
    CloudProtocolError, build_check_request, build_subscription_request,
    check_subscription_response, decode_payload, encode_payload, make_client_id,
    parse_ring_notification, validate_subscription_response,
)

MAX_RESPONSE_BYTES = 65536
REQUEST_TIMEOUT = 12.0
START_TIMEOUT = 60.0
MAX_CONNECTION_ATTEMPTS = 3
RECONNECT_DELAYS = (5.0, 30.0)
REGISTRATION_DELAYS = (*RECONNECT_DELAYS, 60.0, 120.0, 300.0, 900.0)
PHONE_REGISTRATION_DELAYS = (60.0, 300.0, 900.0)
MAX_RING_AGE_SECONDS = 120
SEEN_LIMIT = 256
STORAGE_VERSION = 1
# These are the encrypted LT-device endpoints selected by the WelcomeEye APK.
SUBSCRIBE_URL = 'https://tdpush.push2u.com/pda_more_api.php'
CHECK_URL = 'https://tdpush.push2u.com/pushCheck.php'


class CloudStateError(Exception):
    """Private state is absent or does not belong to this entry."""


def _verify_saved_state(path, key, data):
    """Read the actual file: HA Store can swallow write errors or defer writes."""
    try:
        with open(path, encoding='utf-8') as handle:
            saved = json.load(handle)
    except (OSError, ValueError, TypeError):
        raise CloudStateError() from None
    if saved != {'version': STORAGE_VERSION, 'minor_version': 1, 'key': key, 'data': data}:
        raise CloudStateError()


class V1CloudDoorbell:
    """Own the receiver, subscription and private state for exactly one V1."""

    def __init__(self, hass, entry, on_ring, *, on_state=None):
        self.hass, self.entry = hass, entry
        self._on_ring, self._on_state = on_ring, on_state
        self._uid = entry.unique_id
        self._storage_key = f'welcomeeye_local.v1_cloud.{entry.entry_id}'
        self._task = self._close_task = None
        self._receiver = None
        self._store = self._session = None
        self._data = None
        self._seen = deque(maxlen=SEEN_LIMIT)
        self._save_lock = asyncio.Lock()
        self._message_lock = asyncio.Lock()
        self._transport_diag = {}
        self._closed = True
        self._subscribed = False
        self._diag = {
            'status': 'disabled', 'registration_status': 'not_started',
            'subscription_status': 'not_started', 'connection_attempts': 0,
            'retry_reason': None, 'next_retry_delay': None, 'last_gcm_error': None,
            'messages_received': 0, 'rings_received': 0, 'duplicate_messages': 0,
            'ignored_messages': 0, 'stale_messages': 0, 'malformed_messages': 0,
            'unavailable_timestamp_messages': 0, 'invalid_timestamp_messages': 0,
            'future_timestamp_messages': 0, 'expired_timestamp_messages': 0,
            'last_timestamp_check': 'unobserved',
            'last_message_disposition': 'unobserved',
            'last_error_type': None, 'last_error_stage': None,
            'storage_error_type': None, 'cleanup_error_type': None,
            'delivery_observed': False, 'phone_coexistence_verified': False,
        }

    def _eligible(self):
        try:
            variant = variant_for(self.entry.data)
        except (ValueError, TypeError):
            return False
        return (variant == DeviceVariant.V1
                and self.entry.data.get('v1_cloud_doorbell_enabled') is True
                and self.entry.unique_id == self._uid
                and isinstance(self._uid, str) and bool(self._uid))

    @property
    def connected(self):
        return bool(not self._closed and self._eligible() and self._subscribed
                    and self._receiver is not None and self._receiver.connected)

    @property
    def subscription_status(self):
        """Last vendor subscription result; separate from FCM readiness."""
        return self._diag['subscription_status']

    def diagnostics(self):
        # Explicit scalar allowlist: never forward credentials/receiver payloads.
        if self._receiver is not None:
            self._remember_transport()
        return {**self._diag, 'connected': self.connected,
                'transport': 'fcm', 'scope': 'v1_doorbell_only',
                'fcm': dict(self._transport_diag),
                'quick_connection_attempts': MAX_CONNECTION_ATTEMPTS}

    def _remember_transport(self):
        method = getattr(self._receiver, 'diagnostics', None)
        if method is None:
            return
        values = method()
        # No arbitrary strings/integers from protobufs or HTTP results.
        for name in ('registrations', 'checkins', 'messages', 'delivered',
                     'duplicates', 'malformed', 'ignored', 'callback_errors',
                     'acknowledged'):
            value = values.get(name)
            if type(value) is int and value >= 0:
                self._transport_diag[name] = value
        reason = values.get('last_error')
        from .v1_cloud_fcm import ERROR_REASONS, GCM_ERRORS
        code = values.get('gcm_error')
        if isinstance(code, str) and (code in GCM_ERRORS or code in ('unknown', 'malformed_response')):
            self._diag['last_gcm_error'] = code
        if reason is None or reason in ERROR_REASONS:
            self._transport_diag['last_error'] = reason
        stage = values.get('http_stage')
        if stage in (None, 'checkin', 'gcm_registration', 'installation',
                     'fcm_registration', 'unknown'):
            self._transport_diag['http_stage'] = stage
        status = values.get('http_status')
        if status is None or (type(status) is int and 100 <= status <= 599):
            self._transport_diag['http_status'] = status
        for name, allowed in (
            ('timestamp_source', ('none', 'google_sent_time', 'mcs_sent_milliseconds')),
            ('timestamp_status', ('unobserved', 'valid', 'invalid', 'conflicting',
                                  'missing')),
        ):
            value = values.get(name)
            if isinstance(value, str) and value in allowed:
                self._transport_diag[name] = value
        for name in ('mcs_sent_present', 'google_sent_time_present', 'google_sent_time_valid'):
            value = values.get(name)
            if type(value) is bool:
                self._transport_diag[name] = value
        digits = values.get('mcs_sent_digits')
        if type(digits) is int and 0 <= digits <= 19:
            self._transport_diag['mcs_sent_digits'] = digits

    def _notify(self):
        if not self._closed and self._on_state:
            self._on_state()

    async def start(self):
        if not self._eligible() or (self._task and not self._task.done()):
            return
        self._closed = False
        self._close_task = None
        self._diag['status'] = 'starting'
        # This long-lived receiver must not enter HA's startup task barrier.
        self._task = asyncio.create_task(self._run(), name='welcomeeye-v1-cloud')

    async def cleanup_pending(self):
        """Retry only a previous own unsubscribe after an explicit disable.

        No receiver, registration or new installation is created by this path.
        Merely upgrading an entry without the option does not invoke it.
        """
        if (self.entry.data.get('v1_cloud_doorbell_enabled') is not False
                or variant_for(self.entry.data) != DeviceVariant.V1
                or (self._task and not self._task.done())):
            return
        self._closed = False
        self._close_task = None
        self._task = asyncio.create_task(self._cleanup_only(),
                                         name='welcomeeye-v1-cloud-unsubscribe')

    async def _cleanup_only(self):
        try:
            await self._load(create=False)
            if self._data is not None:
                await self._unsubscribe()
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            self._diag['cleanup_error_type'] = type(exc).__name__
        finally:
            self._diag['status'] = 'disabled'
            self._notify()

    async def _load(self, *, create=True):
        from homeassistant.helpers.storage import Store
        from homeassistant.helpers.aiohttp_client import async_get_clientsession

        self._store = Store(self.hass, STORAGE_VERSION, self._storage_key,
                            private=True, atomic_writes=True)
        self._session = async_get_clientsession(self.hass)
        data = await self._store.async_load()
        if data is None:
            if not create:
                return
            data = {'uid': self._uid, 'client_id': make_client_id(uuid.uuid4().hex),
                    'credentials': None, 'seen': [], 'subscription_pending': False}
        if (not isinstance(data, dict) or data.get('uid') != self._uid
                or not isinstance(data.get('client_id'), str)):
            raise CloudStateError()
        self._data = data
        self._seen.extend(value for value in data.get('seen', [])[-SEEN_LIMIT:]
                          if isinstance(value, str) and len(value) == 64)
        await self._save()

    async def _save(self, *, subscription=None):
        # Cancelling an executor await cannot stop the file-writing thread.
        # Keep lock ownership through verification before propagating cancellation.
        task = asyncio.create_task(self._save_confirmed(subscription),
                                   name='welcomeeye-v1-cloud-save')
        await _finish_task(task, cancel_on_cancel=False)

    async def _save_confirmed(self, subscription):
        async with self._save_lock:
            if self._data is not None:
                self._data['seen'] = list(self._seen)
                saved = deepcopy(self._data)
                if subscription is not None:
                    token, enabled = subscription
                    if not enabled and saved.get('subscription_token') != token:
                        raise CloudStateError()
                    saved['subscription_pending'] = enabled
                    if enabled:
                        saved['subscription_token'] = token
                    else:
                        saved.pop('subscription_token', None)
                await self._store.async_save(saved)
                await self.hass.async_add_executor_job(_verify_saved_state,
                    self.hass.config.path('.storage', self._storage_key), self._storage_key, saved)
                # Commit only these fields, retaining any newer credentials or
                # dedup state queued during the executor work. Failed clearing
                # leaves the old intent intact for close/reload cleanup.
                if subscription is not None:
                    self._data['subscription_pending'] = enabled
                    if enabled:
                        self._data['subscription_token'] = token
                    else:
                        self._data.pop('subscription_token', None)

    async def _credentials_changed(self, credentials):
        token = credentials.get('fcm', {}).get('registration', {}).get('token')
        rotate = (self._data.get('subscription_pending') and isinstance(token, str)
                  and token != self._data.get('subscription_token'))
        if rotate:
            # Keep the old token until its own association has been disabled.
            await self._unsubscribe()
            if self._data.get('subscription_pending'):
                raise CloudStateError()
        self._data['credentials'] = deepcopy(credentials)
        # Save BEFORE associating this installation with the user's device.
        await self._save()
        if rotate and not self._closed and self._eligible():
            await self._subscribe(token)

    def _receiver_factory(self):
        # Imported only after opt-in; no registration or network on module import.
        from .v1_cloud_fcm import FCMReceiver
        return FCMReceiver(
            self._session, self._message, self._credentials_changed,
            credentials=self._data.get('credentials'), on_state=self._notify)

    async def _post(self, url, payload):
        async with asyncio.timeout(REQUEST_TIMEOUT):
            async with self._session.post(
                    url, data=encode_payload(payload), allow_redirects=False,
                    headers={'Content-Type': 'text/plain; charset=utf-8'}) as response:
                if response.status != 200:
                    raise CloudStateError()
                body = bytearray()
                async for chunk in response.content.iter_chunked(4096):
                    body.extend(chunk)
                    if len(body) > MAX_RESPONSE_BYTES:
                        raise CloudStateError()
                return decode_payload(bytes(body))

    async def _subscribe(self, token):
        self._diag['subscription_status'] = 'registering'
        self._notify()
        # Persist intent first, so cancellation/lost HTTP reply can still clean up.
        await self._save(subscription=(token, True))
        result = await self._post(SUBSCRIBE_URL, build_subscription_request(
            self._data['client_id'], token, self._uid, True))
        validate_subscription_response(result)
        self._diag['subscription_status'] = 'accepted'
        self._notify()
        result = await self._post(CHECK_URL, build_check_request(
            self._data['client_id'], self._uid))
        if not check_subscription_response(result, token):
            raise CloudStateError()
        self._subscribed = True
        self._diag['subscription_status'] = 'confirmed'
        self._notify()

    async def _unsubscribe(self):
        self._subscribed = False
        self._notify()
        if not self._data or not self._data.get('subscription_pending'):
            return
        token = self._data['subscription_token']
        try:
            result = await self._post(SUBSCRIBE_URL, build_subscription_request(
                self._data['client_id'], token,
                self._uid, False))
            validate_subscription_response(result)
            await self._save(subscription=(token, False))
            self._diag['subscription_status'] = 'disabled'
        except Exception as exc:
            # Keep private intent for the next reload. Never disable all clients.
            self._diag['cleanup_error_type'] = type(exc).__name__
            self._diag['subscription_status'] = 'cleanup_pending'

    def _registration_retry(self, exc, failures):
        """Only a temporary Google failure can extend the usual three attempts."""
        from .v1_cloud_fcm import FCMError
        delays = REGISTRATION_DELAYS
        if isinstance(exc, FCMError) and exc.reason == 'registration_rejected':
            values = self._receiver.diagnostics()
            reason = values.get('gcm_error')
            if reason == 'PHONE_REGISTRATION_ERROR' and self._data.get('credentials') is None:
                # The rejected first enrollment never reached private storage.
                # A later attempt will perform its own check-in.
                delays = PHONE_REGISTRATION_DELAYS
            elif reason not in ('SERVICE_NOT_AVAILABLE', 'INTERNAL_SERVER_ERROR'):
                return None, None
            hint = values.get('retry_after_seconds')
            if hint == RETRY_AFTER_TOO_LONG:
                return None, None
            if type(hint) is not int or not 0 <= hint <= MAX_RETRY_AFTER:
                hint = None
        else:
            reason, hint = fcm_retry_failure(exc, self._receiver)
            if reason is None:
                if isinstance(exc, FCMError) or failures > len(RECONNECT_DELAYS):
                    return None, None
                return 'registration_failed', RECONNECT_DELAYS[failures - 1]
        delay = delays[min(failures - 1, len(delays) - 1)]
        return reason, max(delay, hint or 0)

    async def _run(self):
        stage = 'storage'
        try:
            await self._load()
            registration_failures = other_failures = 0
            while not self._closed and self._eligible():
                self._diag['connection_attempts'] += 1
                self._diag.update(next_retry_delay=None, retry_reason=None)
                stage = 'cleanup'
                try:
                    # Remove an uncertain previous association of THIS identity.
                    if self._data.get('subscription_pending'):
                        await self._unsubscribe()
                        if self._data.get('subscription_pending'):
                            raise CloudStateError()
                    stage = 'fcm_registration'
                    self._diag.update(status='connecting', registration_status='registering')
                    self._receiver = self._receiver_factory()
                    async with asyncio.timeout(START_TIMEOUT):
                        token = await self._receiver.register()
                    registration_failures = 0
                    self._diag['registration_status'] = 'registered'
                    stage = 'vendor_subscription'
                    await self._subscribe(token)
                    stage = 'fcm_receive'
                    self._diag['status'] = 'listening'
                    self._diag['last_error_type'] = None
                    self._diag['last_error_stage'] = None
                    self._notify()
                    await self._receiver.run()
                    if not self._closed:
                        raise ConnectionError()
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    self._diag['last_error_type'] = type(exc).__name__
                    self._diag['last_error_stage'] = stage
                    self._diag['status'] = 'disconnected'
                    if stage == 'fcm_registration':
                        self._diag['registration_status'] = 'failed'
                        registration_failures += 1
                        reason, delay = self._registration_retry(exc, registration_failures)
                    else:
                        other_failures += 1
                        reason = stage
                        delay = (RECONNECT_DELAYS[other_failures - 1]
                                 if other_failures < MAX_CONNECTION_ATTEMPTS else None)
                finally:
                    if self._receiver:
                        self._remember_transport()
                        await self._receiver.close()
                        self._receiver = None
                    self._notify()
                if self._closed or not self._eligible():
                    return
                if delay is None:
                    self._diag['status'] = 'failed_reload_required'
                    return
                self._diag.update(status='retry_wait', retry_reason=reason, next_retry_delay=delay)
                self._notify()
                await asyncio.sleep(delay)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            self._diag['status'] = 'failed_reload_required'
            self._diag['last_error_type'] = type(exc).__name__
            self._diag['last_error_stage'] = stage
        finally:
            self._diag.update(next_retry_delay=None, retry_reason=None)
            await self._unsubscribe()
            self._notify()

    async def _message(self, data, persistent_id, sent_ms):
        async with self._message_lock:
            await self._handle_message(data, persistent_id, sent_ms)

    async def _handle_message(self, data, persistent_id, sent_ms):
        if self._closed or not self._eligible() or not self._subscribed:
            return
        self._diag['messages_received'] += 1
        # UTC transport time, not the timezone-less local timestamp inside LT.
        # Reject backlog and unknown times rather than ring for a previous visit.
        if sent_ms is None or (type(sent_ms) is int and sent_ms == 0):
            # The adapter uses 0 for absent, invalid or conflicting metadata;
            # its separate timestamp_status explains which one was observed.
            timestamp_check = 'unavailable'
        elif type(sent_ms) is not int or not 0 < sent_ms <= (1 << 63) - 1:
            timestamp_check = 'invalid'
        else:
            age = time.time() - sent_ms / 1000
            timestamp_check = ('future' if age < -30 else
                               'expired' if age > MAX_RING_AGE_SECONDS else 'accepted')
        self._diag['last_timestamp_check'] = timestamp_check
        if timestamp_check != 'accepted':
            # Keep the aggregate for older diagnostic consumers. Only bounded
            # reason enums/counters escape; no timestamp, age or payload is kept.
            self._diag['stale_messages'] += 1
            self._diag[f'{timestamp_check}_timestamp_messages'] += 1
            self._diag['last_message_disposition'] = 'timestamp_rejected'
            return
        try:
            ring = parse_ring_notification(data, self._uid)
        except CloudProtocolError:
            self._diag['malformed_messages'] += 1
            self._diag['last_message_disposition'] = 'malformed'
            return
        if ring is None:
            self._diag['ignored_messages'] += 1
            self._diag['last_message_disposition'] = 'other_device_or_event'
            return
        key = ring.dedup_key
        transport_key = hashlib.sha256(str(persistent_id).encode()).hexdigest()
        if key in self._seen or (persistent_id and transport_key in self._seen):
            self._diag['duplicate_messages'] += 1
            self._diag['last_message_disposition'] = 'duplicate'
            return
        previous = self._seen.copy()
        self._seen.append(key)
        if persistent_id:
            self._seen.append(transport_key)
        # Commit the replay keys before notifying HA. A crash between the
        # commit and event delivery may lose this ring, but cannot replay it.
        try:
            await self._save()
        except Exception as exc:
            self._seen = previous
            self._diag['storage_error_type'] = type(exc).__name__
            self._diag['last_message_disposition'] = 'event_storage_failed'
            return
        if self._closed or not self._eligible() or not self._subscribed:
            return
        self._diag['rings_received'] += 1
        self._diag['last_message_disposition'] = 'ring'
        self._diag['delivery_observed'] = True
        self._on_ring(ring.channel)

    async def close(self):
        self._closed = True  # Invalidate callbacks before awaiting anything.
        if self._close_task is None:
            self._close_task = asyncio.create_task(self._close(),
                                                  name='welcomeeye-v1-cloud-close')
        await _finish_task(self._close_task, cancel_on_cancel=False)

    async def _close(self):
        if self._task and not self._task.done():
            self._task.cancel()
        if self._task:
            await asyncio.gather(self._task, return_exceptions=True)
        async with self._message_lock:
            pass  # A callback may still be completing its atomic store write.
        self._diag['status'] = 'stopped'
