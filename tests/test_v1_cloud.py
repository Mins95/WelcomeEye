"""Synthetic LT/FCM controller lifecycle. No Google/provider/device traffic."""
import asyncio
from copy import deepcopy
import json
import ssl
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from load_integration import load
from test_v1_cloud_fcm import Response, credentials, fcm

cloud = load('v1_cloud')


async def save_fixture_state(controller, data):
    path = Path(controller.hass.config.path('.storage', controller._storage_key))
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps({'version': cloud.STORAGE_VERSION, 'minor_version': 1,
                                'key': controller._storage_key, 'data': data}), encoding='utf-8')


class Receiver:
    def __init__(self, owner):
        self.owner = owner
        self.connected = False
        self.closed = False
        self.ready = asyncio.Event()

    async def register(self):
        await self.owner._credentials_changed({'fcm': {'registration': {'token': 'PRIVATE_TOKEN'}}})
        return 'PRIVATE_TOKEN'

    async def run(self):
        self.connected = True
        self.owner._notify()
        self.ready.set()
        await asyncio.Event().wait()

    async def close(self):
        self.connected = False
        self.closed = True


class ControllerTests(unittest.IsolatedAsyncioTestCase):
    def fixture(self, *, variant='connect_v1', enabled=True):
        entry = SimpleNamespace(entry_id='synthetic-entry', unique_id='PRIVATE_UID',
            data={'device_variant': variant, 'v1_cloud_doorbell_enabled': enabled})
        calls, snapshots = [], []
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        directory = Path(temporary.name)
        hass = SimpleNamespace(config=SimpleNamespace(path=lambda *parts: str(directory.joinpath(*parts))),
            async_add_executor_job=lambda func, *args: asyncio.to_thread(func, *args))
        controller = cloud.V1CloudDoorbell(hass, entry, Mock(), on_state=Mock())

        async def save(data):
            snapshots.append(deepcopy(data))
            await save_fixture_state(controller, data)
        store = SimpleNamespace(async_save=AsyncMock(side_effect=save))

        async def load_state():
            controller._store = store
            controller._data = {'uid': entry.unique_id, 'client_id':
                cloud.make_client_id('0123456789abcdef0123456789abcdef'),
                'credentials': None, 'subscription_pending': False, 'seen': []}

        async def post(url, payload):
            calls.append((url, deepcopy(payload)))
            if url == cloud.CHECK_URL:
                return {'re': '1', 'data': [{'app_token': 'PRIVATE_TOKEN'}]}
            return {'re': '1'}

        receiver = Receiver(controller)
        controller._load = AsyncMock(side_effect=load_state)
        controller._post = AsyncMock(side_effect=post)
        controller._receiver_factory = Mock(return_value=receiver)
        return controller, receiver, calls, snapshots

    async def running(self):
        controller, receiver, calls, snapshots = self.fixture()
        await controller.start()
        await asyncio.wait_for(receiver.ready.wait(), 1)
        self.addAsyncCleanup(controller.close)
        return controller, receiver, calls, snapshots

    def message(self, uid='PRIVATE_UID', event=14, stamp='20260102123456'):
        return {'message_content': f'0|{uid}|0|{event}|{stamp}|[PRIVATE_NAME]'}

    async def test_disabled_non_v1_unknown_and_wrong_family_make_no_io(self):
        for variant, enabled in [('connect_v1', False), ('connect2_r001', True), ('connect2_r002', True),
                                 ('connect3', True), ('legacy_unknown', True), ('connect_v1', 'true')]:
            with self.subTest(variant=variant, enabled=enabled):
                controller, _, _, _ = self.fixture(variant=variant, enabled=enabled)
                await controller.start()
                controller._load.assert_not_called()
                controller._receiver_factory.assert_not_called()
                self.assertFalse(controller.connected)
                await controller.close()

    async def test_start_background_independent_identity_and_own_cleanup(self):
        controller, receiver, calls, snapshots = await self.running()
        self.assertTrue(controller.connected)
        self.assertEqual(len(calls), 2)
        request = calls[0][1]
        self.assertNotIn('password', json.dumps(request))
        self.assertTrue(any(item.get('credentials') for item in snapshots))
        self.assertTrue(snapshots[-1]['subscription_pending'])
        await controller.start()
        self.assertEqual(controller._receiver_factory.call_count, 1)
        await controller.close()
        self.assertTrue(receiver.closed)
        self.assertFalse(controller.connected)
        self.assertTrue(controller._task.done())
        self.assertEqual(calls[-1][1]['dev_list'][0]['switch_state'], '0')
        self.assertEqual(calls[-1][1]['account'], request['account'])
        self.assertEqual(calls[-1][1]['app_token_list'], request['app_token_list'])
        self.assertFalse(snapshots[-1]['subscription_pending'])

    async def test_only_correct_device_ring_fires_and_duplicates_are_persisted(self):
        controller, _, _, snapshots = await self.running()
        now = int(cloud.time.time() * 1000)
        await controller._message(self.message(uid='OTHER'), 'p0', now)
        await controller._message(self.message(event=26), 'p1', now)
        await controller._message(self.message(), 'PRIVATE_PERSISTENT_ID', now)
        await controller._message(self.message(), 'different-transport-id', now)
        await controller._message(self.message(stamp='20260102123457'), 'PRIVATE_PERSISTENT_ID', now)
        controller._on_ring.assert_called_once_with(1)
        self.assertEqual(controller.diagnostics()['duplicate_messages'], 2)
        self.assertEqual(len(snapshots[-1]['seen']), 2)
        self.assertTrue(all(len(value) == 64 for value in snapshots[-1]['seen']))
        diag = json.dumps(controller.diagnostics())
        for private in ('PRIVATE_UID', 'PRIVATE_TOKEN', 'PRIVATE_PERSISTENT_ID', 'PRIVATE_NAME',
                        'message_content', 'subscription_token', 'client_id'):
            self.assertNotIn(private, diag)

    async def test_late_unknown_and_future_transport_times_never_ring(self):
        controller, _, _, _ = await self.running()
        now = int(cloud.time.time() * 1000)
        for sent in (0, None, 'now', now - 121000, now + 31000):
            await controller._message(self.message(), 'id', sent)
        self.assertEqual(controller.diagnostics()['stale_messages'], 5)
        controller._on_ring.assert_not_called()

    async def test_timestamp_reasons_are_distinct_and_do_not_weaken_freshness(self):
        controller, _, _, _ = await self.running()
        now = 1791388800
        cases = ((0, 'unavailable'), (None, 'unavailable'), (True, 'invalid'),
                 ('1791388800000', 'invalid'), (-1, 'invalid'), (10 ** 400, 'invalid'),
                 (now * 1000 + 30001, 'future'), (now * 1000 - 120001, 'expired'))
        with patch.object(cloud.time, 'time', return_value=now):
            for sent, reason in cases:
                await controller._message(self.message(), 'id', sent)
                diag = controller.diagnostics()
                self.assertEqual(diag['last_timestamp_check'], reason)
                self.assertEqual(diag['last_message_disposition'], 'timestamp_rejected')
            controller._on_ring.assert_not_called()
            diag = controller.diagnostics()
            self.assertEqual(diag['unavailable_timestamp_messages'], 2)
            self.assertEqual(diag['invalid_timestamp_messages'], 4)
            self.assertEqual(diag['future_timestamp_messages'], 1)
            self.assertEqual(diag['expired_timestamp_messages'], 1)
            self.assertEqual(diag['stale_messages'], 8)
            # Both existing inclusive limits remain accepted, with distinct rings.
            await controller._message(self.message(), 'edge-old', now * 1000 - 120000)
            await controller._message(self.message(stamp='20260102123457'), 'edge-future', now * 1000 + 30000)
        self.assertEqual(controller._on_ring.call_count, 2)
        diag = controller.diagnostics()
        self.assertEqual(diag['last_timestamp_check'], 'accepted')
        self.assertEqual(diag['last_message_disposition'], 'ring')
        for secret in ('1791388800', '202601021234', 'PRIVATE_'):
            self.assertNotIn(secret, json.dumps(diag))

    async def test_timestamp_transport_diagnostics_are_allowlisted(self):
        controller, receiver, _, _ = await self.running()
        metadata = {
            'timestamp_source': 'google_sent_time', 'timestamp_status': 'valid',
            'mcs_sent_present': True, 'mcs_sent_digits': 13,
            'google_sent_time_present': True, 'google_sent_time_valid': True,
            'sent': 1791388800000, 'google.sent_time': '1791388800000',
            'payload': self.message(), 'unknown': 'PRIVATE_UID',
        }
        receiver.diagnostics = Mock(return_value=metadata)
        diag = controller.diagnostics()['fcm']
        for field in ('timestamp_source', 'timestamp_status', 'mcs_sent_present',
                      'mcs_sent_digits', 'google_sent_time_present', 'google_sent_time_valid'):
            self.assertEqual(diag[field], metadata[field])
        for secret in ('1791388800000', 'PRIVATE_', 'message_content', 'google.sent_time'):
            self.assertNotIn(secret, json.dumps(diag))
        # Unknown strings and numeric values must never escape the allowlist.
        receiver.diagnostics.return_value = {
            'timestamp_source': 'PRIVATE_UID', 'timestamp_status': 'PRIVATE_TOKEN',
            'mcs_sent_present': 'PRIVATE_', 'google_sent_time_present': 1791388800000,
            'google_sent_time_valid': 'PRIVATE_', 'mcs_sent_digits': 1791388800000,
        }
        self.assertEqual(controller.diagnostics()['fcm'], diag)

    async def test_malformed_does_not_prevent_next_notification(self):
        controller, _, _, _ = await self.running()
        now = int(cloud.time.time() * 1000)
        await controller._message({'message_content': 'invalid'}, 'bad', now)
        await controller._message(self.message(), 'good', now)
        controller._on_ring.assert_called_once()

    async def test_no_callback_after_unload_disable_or_changed_uid(self):
        for change in ('stop', 'disable', 'uid'):
            with self.subTest(change=change):
                controller, receiver, _, _ = await self.running()
                if change == 'stop':
                    await controller.close()
                elif change == 'disable':
                    controller.entry.data['v1_cloud_doorbell_enabled'] = False
                else:
                    controller.entry.unique_id = 'OTHER'
                await controller._message(self.message(), 'late', int(cloud.time.time() * 1000))
                controller._on_ring.assert_not_called()
                self.assertFalse(controller.connected)
                await controller.close()
                self.assertTrue(receiver.closed)

    def google_fixture(self, replies):
        controller, _, calls, snapshots = self.fixture()
        receivers = []
        session = Mock()
        session.post.side_effect = replies
        ready = asyncio.Event()

        def factory():
            if receivers:
                self.assertTrue(receivers[-1].diagnostics()['closed'])
            receiver = cloud.V1CloudDoorbell._receiver_factory(controller)
            receiver._ssl = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
            receivers.append(receiver)

            async def listen():
                await receiver._state(True)
                ready.set()
                await asyncio.Event().wait()

            receiver.run = listen
            return receiver

        controller._session = session
        controller._receiver_factory.side_effect = factory
        self.addAsyncCleanup(controller.close)
        return controller, session, ready, calls, snapshots

    @staticmethod
    def checkin(identity):
        return Response(fcm.AndroidCheckinResponse(
            stats_ok=True, android_id=identity, security_token=456).SerializeToString())

    async def test_recover_after_repeated_http_200_refusals_then_deliver_ring(self):
        for code, delays in (
            ('PHONE_REGISTRATION_ERROR', [60, 300, 900, 900]),
            ('SERVICE_NOT_AVAILABLE', [5, 30, 60, 120, 300, 900, 900]),
        ):
            with self.subTest(code=code):
                replies = []
                for i in range(len(delays)):
                    replies.extend([self.checkin(100 + i), Response(f'Error={code}'.encode())])
                replies.extend([self.checkin(200), Response(b'token=PRIVATE_GCM_TOKEN'),
                    Response(b'{"fid":"fid","refreshToken":"PRIVATE_REFRESH",'
                             b'"authToken":{"token":"PRIVATE_AUTH","expiresIn":"3600s"}}'),
                    Response(b'{"token":"PRIVATE_TOKEN"}')])
                controller, session, ready, calls, snapshots = self.google_fixture(replies)
                waited = []

                async def wait(delay):
                    waited.append(delay)
                    self.assertFalse(calls or snapshots)
                    self.assertIsNone(controller._receiver)
                    self.assertEqual(controller.diagnostics()['retry_reason'], code)

                with patch.object(cloud.asyncio, 'sleep', wait):
                    await controller.start()
                    await asyncio.wait_for(ready.wait(), 2)
                self.assertEqual(waited, delays)
                self.assertEqual(session.post.call_count, len(replies))
                self.assertTrue(all(reply.exited for reply in replies))
                self.assertTrue(controller.connected)
                self.assertEqual(controller.subscription_status, 'confirmed')
                self.assertEqual(len(calls), 2)
                report = controller.diagnostics()
                self.assertEqual(report['last_gcm_error'], code)
                self.assertIsNone(report['next_retry_delay'])
                self.assertIsNone(report['last_error_type'])
                self.assertNotIn('PRIVATE', json.dumps(report))
                await controller._message(self.message(), 'id', int(cloud.time.time() * 1000))
                controller._on_ring.assert_called_once_with(1)
                await controller.close()

    async def test_unrecognized_or_permanent_refusal_stops_without_exporting_text(self):
        for body, code in ((b'Error=INVALID_SENDER', 'INVALID_SENDER'),
                           (b'Error=AUTHENTICATION_FAILED', 'AUTHENTICATION_FAILED'),
                           (b'Error=PHONE_REGISTRATION_ERROR\nPRIVATE_UID', 'unknown'),
                           (b'Error=PRIVATE_DATA', 'unknown'),
                           (b'token=PRIVATE_TOKEN\nError=123', 'malformed_response'),
                           (b'\xffPRIVATE_TOKEN', 'malformed_response')):
            with self.subTest(code=code):
                controller, session, _, calls, saves = self.google_fixture([
                    self.checkin(123), Response(body)])
                await controller.start()
                await asyncio.wait_for(controller._task, 1)
                report = controller.diagnostics()
                self.assertEqual(report['last_gcm_error'], code)
                self.assertEqual(report['status'], 'failed_reload_required')
                self.assertEqual(report['fcm']['last_error'], 'registration_rejected')
                self.assertEqual(report['fcm']['http_status'], 200)
                self.assertEqual(report['fcm']['http_stage'], 'gcm_registration')
                self.assertNotIn('PRIVATE', json.dumps(report))
                self.assertEqual(session.post.call_count, 2)
                self.assertFalse(calls or saves)
                await controller.close()

    async def test_retry_after_and_unload_during_backoff(self):
        for status in (200, 429, 503):
            with self.subTest(status=status):
                reply = Response(b'Error=SERVICE_NOT_AVAILABLE', status)
                reply.headers = {'Retry-After': '7200'}
                controller, session, _, calls, saves = self.google_fixture([self.checkin(123), reply])
                waiting = asyncio.Event()
                controller._on_state = lambda: waiting.set() if controller._diag['status'] == 'retry_wait' else None
                await controller.start()
                await asyncio.wait_for(waiting.wait(), 1)
                self.assertEqual(controller.diagnostics()['next_retry_delay'], 7200)
                await controller.start()
                await asyncio.wait_for(controller.close(), 1)
                self.assertTrue(controller._task.done())
                self.assertIsNone(controller.diagnostics()['next_retry_delay'])
                self.assertEqual(session.post.call_count, 2)
                self.assertFalse(calls or saves)

    async def test_terminal_checkin_failure_or_excessive_retry_hint_stops(self):
        slow = Response(b'Error=PHONE_REGISTRATION_ERROR')
        slow.headers = {'Retry-After': '86401'}
        for replies in ([self.checkin(123), slow], [Response(b'PRIVATE', 403)],
                        [ssl.SSLCertVerificationError('PRIVATE_TLS')]):
            with self.subTest(count=len(replies)):
                controller, session, _, calls, saves = self.google_fixture(replies)
                await controller.start()
                await asyncio.wait_for(controller._task, 1)
                report = controller.diagnostics()
                self.assertEqual(report['status'], 'failed_reload_required')
                self.assertIsNone(report['next_retry_delay'])
                self.assertNotIn('PRIVATE', json.dumps(report))
                self.assertEqual(session.post.call_count, len(replies))
                self.assertFalse(calls or saves)
                await controller.close()

    async def test_saved_enrollment_survives_temporary_checkin_failure(self):
        controller, session, ready, _, _ = self.google_fixture([
            Response(b'', 503), self.checkin(123456)])
        load_state = controller._load.side_effect
        saved = credentials()
        saved['fcm']['registration']['token'] = 'PRIVATE_TOKEN'

        async def restore():
            await load_state()
            controller._data['credentials'] = deepcopy(saved)

        controller._load.side_effect = restore
        with patch.object(cloud.asyncio, 'sleep', AsyncMock()) as wait:
            await controller.start()
            await asyncio.wait_for(ready.wait(), 2)
        wait.assert_awaited_once_with(5)
        self.assertEqual(session.post.call_count, 2)
        for call in session.post.call_args_list:
            self.assertEqual(call.args[0], fcm.GCM_CHECKIN_URL)
            self.assertEqual(fcm.AndroidCheckinRequest.FromString(call.kwargs['data']).id, 123456)
        self.assertEqual(controller._data['credentials']['keys'], saved['keys'])
        self.assertTrue(controller.connected)

    async def test_registration_failure_is_finite_sanitized_and_nonblocking(self):
        controller, receiver, calls, _ = self.fixture()
        receiver.register = AsyncMock(side_effect=ValueError('PRIVATE_TOKEN PRIVATE_UID'))
        with patch.object(cloud, 'RECONNECT_DELAYS', (0, 0)):
            await controller.start()
            await asyncio.wait_for(controller._task, 2)
        self.assertEqual(receiver.register.await_count, 3)
        self.assertEqual(calls, [])
        diag = controller.diagnostics()
        self.assertEqual(diag['status'], 'failed_reload_required')
        self.assertEqual(diag['last_error_type'], 'ValueError')
        self.assertNotIn('PRIVATE', json.dumps(diag))
        await controller.close()

    async def test_provider_rejection_never_announces_connected(self):
        controller, receiver, _, _ = self.fixture()
        controller._post = AsyncMock(return_value={'re': '0'})
        with patch.object(cloud, 'RECONNECT_DELAYS', (0, 0)):
            await controller.start()
            await asyncio.wait_for(controller._task, 2)
        self.assertFalse(controller.connected)
        self.assertFalse(receiver.ready.is_set())
        self.assertEqual(controller.diagnostics()['subscription_status'], 'cleanup_pending')
        self.assertTrue(controller._data['subscription_pending'])
        await controller.close()

    async def test_cancellation_during_subscription_still_disables_own_intent(self):
        controller, receiver, _, snapshots = self.fixture()
        started = asyncio.Event()
        disabled = []
        async def post(url, data):
            if data.get('dev_list', [{}])[0].get('switch_state') == '0':
                disabled.append(data)
                return {'re': '1'}
            started.set()
            await asyncio.Event().wait()
        controller._post = AsyncMock(side_effect=post)
        await controller.start()
        await asyncio.wait_for(started.wait(), 1)
        await asyncio.wait_for(controller.close(), 1)
        self.assertEqual(len(disabled), 1)
        self.assertTrue(receiver.closed)
        self.assertFalse(snapshots[-1]['subscription_pending'])

    async def test_close_before_background_task_starts_and_repeat_close(self):
        controller, _, _, _ = self.fixture()
        await controller.start()
        await controller.close()
        await controller.close()
        self.assertTrue(controller._task.done())

    async def test_cancelled_close_drains_cleanup_before_propagating_cancel(self):
        controller, receiver, _, _ = await self.running()
        entered, finish = asyncio.Event(), asyncio.Event()
        async def disable(url, data):
            entered.set()
            await finish.wait()
            return {'re': '1'}
        controller._post = AsyncMock(side_effect=disable)
        closing = asyncio.create_task(controller.close())
        await entered.wait()
        closing.cancel()
        await asyncio.sleep(0)
        closing.cancel()
        await asyncio.sleep(0)
        self.assertFalse(closing.done())
        finish.set()
        with self.assertRaises(asyncio.CancelledError):
            await closing
        self.assertTrue(controller._task.done())
        self.assertTrue(controller._close_task.done())
        self.assertTrue(receiver.closed)

    async def test_crash_cannot_replay_a_delivered_ring_even_with_slow_storage(self):
        controller, _, _, snapshots = await self.running()
        started, finish = asyncio.Event(), asyncio.Event()
        original = controller._store.async_save
        async def delayed(data):
            started.set()
            await finish.wait()
            await original(data)
        controller._store.async_save = AsyncMock(side_effect=delayed)
        now = int(cloud.time.time() * 1000)
        first = asyncio.create_task(controller._message(self.message(), 'first', now))
        await started.wait()
        controller._on_ring.assert_not_called()
        second = asyncio.create_task(controller._message(self.message(stamp='20260102123556'), 'second', now))
        finish.set()
        await asyncio.gather(first, second)
        self.assertEqual(controller._on_ring.call_count, 2)
        self.assertEqual(len(snapshots[-1]['seen']), 4)
        # Restore only what was durable before a simulated kill; no final flush.
        restored, _, _, _ = await self.running()
        restored._seen.extend(snapshots[-1]['seen'])
        await restored._message(self.message(), 'first', now)
        restored._on_ring.assert_not_called()
        self.assertEqual(restored.diagnostics()['duplicate_messages'], 1)

    async def test_unverified_disk_write_never_rings(self):
        controller, _, _, _ = await self.running()
        with patch.object(controller, '_save', AsyncMock(side_effect=OSError)):
            await controller._message(self.message(), 'new', int(cloud.time.time() * 1000))
        controller._on_ring.assert_not_called()
        self.assertEqual(controller.diagnostics()['last_message_disposition'], 'event_storage_failed')


if __name__ == '__main__':
    unittest.main()
