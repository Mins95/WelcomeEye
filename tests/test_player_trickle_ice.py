"""Trickle ICE lifecycle and input bounds on the private card signaling socket."""
import asyncio
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock

from test_player_multichannel import cameras, player


class PlayerTrickleTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.devices = cameras()
        self.entity = 'camera.renamed_primary'
        self.camera = self.devices[self.entity]
        self.allowed = set(self.devices)
        self.module, self.connection, _ = player(self.devices, self.allowed)
        self.camera.rtc.candidate = AsyncMock(return_value=True)
        self.send_answer = SimpleNamespace(as_dict=lambda: {'type': 'answer', 'answer': 'synthetic'})
        async def answer(offer, session_id, send, **kwargs):
            send(self.send_answer)
        self.camera.rtc.offer.side_effect = answer
        self.line = {'candidate': 'candidate:1 1 udp 100 192.0.2.1 45000 typ host',
                     'sdpMid': 'video', 'sdpMLineIndex': 0, 'usernameFragment': 'fixture'}
        self.session = await self.open_viewer(1)

    async def open_viewer(self, offer_id):
        await self.module.player_offer(None, self.connection,
            {'id': offer_id, 'entity_id': self.entity, 'offer': 'synthetic offer'})
        return self.connection.subscriptions[offer_id].welcomeeye_session['session_id']

    async def send(self, value, *, session=None, connection=None, entity=None, request_id=5):
        await self.module.player_candidate(None, connection or self.connection,
            {'id': request_id, 'entity_id': entity or self.entity, 'session_id': session or self.session,
             'candidate': value})

    async def test_only_final_null_ends_all_transports_and_late_relay_is_delivered(self):
        await self.send({'candidate': '', 'sdpMid': 'audio'})
        self.camera.rtc.candidate.assert_not_awaited()
        relay = {**self.line, 'candidate': 'candidate:2 1 udp 123 192.0.2.2 45001 typ relay'}
        await self.send(relay)
        session, candidate = self.camera.rtc.candidate.await_args.args
        self.assertEqual((session, candidate.candidate, candidate.sdp_mid, candidate.sdp_m_line_index),
                         (self.session, relay['candidate'], 'video', 0))
        await self.send(None)
        self.camera.rtc.candidate.assert_awaited_with(self.session, None)
        await self.send(self.line)
        await self.send(None)
        self.assertEqual(self.camera.rtc.candidate.await_count, 2)
        self.assertEqual(self.connection.send_error.call_count, 2)

    async def test_candidate_requires_same_socket_entity_camera_and_read_permission(self):
        _, stranger, _ = player(self.devices)
        await self.send(self.line, connection=stranger)
        stranger.send_error.assert_called_once()
        await self.send(self.line, entity='camera.arbitrary_secondary')
        await self.send(self.line, session='a' * 32)
        self.allowed.remove(self.entity)
        await self.send(self.line)
        self.allowed.add(self.entity)
        self.devices[self.entity] = cameras()[self.entity]
        await self.send(self.line)
        self.assertEqual(self.connection.send_error.call_count, 4)
        self.camera.rtc.candidate.assert_not_awaited()

    async def test_two_viewers_on_one_socket_only_deliver_to_answered_active_session(self):
        self.camera.rtc.offer.side_effect = None
        second = await self.open_viewer(2)
        await self.send(self.line, session=second)
        self.connection.send_error.assert_called_once()
        self.camera.rtc.candidate.assert_not_awaited()
        await self.send(self.line)
        self.assertEqual(self.camera.rtc.candidate.await_args.args[0], self.session)
        await self.module.player_stop(None, self.connection, {'id': 8, 'entity_id': self.entity,
                                                              'session_id': self.session})
        await self.send(self.line)
        self.assertEqual(self.camera.rtc.candidate.await_count, 1)
        self.camera.rtc.offer.await_args.args[2](self.send_answer)
        await self.send(self.line, session=second)
        self.assertEqual(self.camera.rtc.candidate.await_args.args[0], second)

    async def test_concurrent_end_waits_for_candidate_and_stop_rejects_waiters(self):
        entered, release = asyncio.Event(), asyncio.Event()
        async def delayed(*args):
            entered.set()
            await release.wait()
            return True
        self.camera.rtc.candidate.side_effect = delayed
        sending = asyncio.create_task(self.send(self.line))
        await entered.wait()
        ending = asyncio.create_task(self.send(None, request_id=6))
        await asyncio.sleep(0)
        self.assertFalse(ending.done())
        self.assertEqual(self.camera.rtc.candidate.await_count, 1)
        await self.module.player_stop(None, self.connection, {'id': 7, 'entity_id': self.entity,
                                                              'session_id': self.session})
        release.set()
        await asyncio.gather(sending, ending)
        self.assertEqual(self.camera.rtc.candidate.await_count, 1)
        self.assertEqual(self.connection.send_error.call_count, 2)

    async def test_peer_gone_parse_error_and_candidate_limit_are_contained(self):
        await self.send({**self.line, 'candidate': 'PRIVATE INVALID INPUT'})
        self.assertEqual(self.connection.send_error.call_args.args[1], 'invalid_candidate')
        self.assertNotIn('PRIVATE', repr(self.connection.send_error.call_args))
        self.camera.rtc.candidate.return_value = False
        await self.send(self.line)
        self.assertEqual(self.connection.send_error.call_args.args[1], 'session_unavailable')
        self.camera.rtc.candidate.side_effect = ValueError('PRIVATE CANDIDATE')
        await self.send(self.line)
        self.assertEqual(self.connection.send_error.call_args.args[1], 'invalid_candidate')
        self.assertNotIn('PRIVATE', repr(self.connection.send_error.call_args))
        self.module._MAX_PLAYER_CANDIDATES = 2
        await self.send(self.line)
        self.assertEqual(self.connection.send_error.call_args.args[1], 'candidate_limit')
        self.assertEqual(self.camera.rtc.candidate.await_count, 2)

    async def test_number_of_candidates_is_bounded_with_one_extra_slot_for_global_end(self):
        for index in range(self.module._MAX_PLAYER_CANDIDATES):
            await self.send(self.line, request_id=5 + index)
        await self.send(self.line, request_id=300)
        self.assertEqual(self.connection.send_error.call_args.args[1], 'candidate_limit')
        await self.send(None, request_id=301)
        self.camera.rtc.candidate.assert_awaited_with(self.session, None)
        self.connection.send_result.assert_called_with(301)
        await self.send(None, request_id=302)
        self.assertEqual(self.camera.rtc.candidate.await_count, self.module._MAX_PLAYER_CANDIDATES + 1)

    def test_candidate_shape_lengths_and_target_constraint(self):
        invalid = [False, {}, {'candidate': 2}, {'candidate': 'x' * 4097},
                   {'candidate': self.line['candidate']}, {**self.line, 'sdpMid': 'x' * 257},
                   {**self.line, 'sdpMLineIndex': True}, {**self.line, 'sdpMLineIndex': 65536},
                   {**self.line, 'usernameFragment': 'x' * 257}, {**self.line, 'extra': []},
                   {**self.line, 'candidate': 'candidate:1\r\nnew-line'}]
        for value in invalid:
            with self.subTest(value=type(value)), self.assertRaises(ValueError):
                self.module._parse_player_candidate(value)
        self.assertIsNone(self.module._parse_player_candidate(None))
        self.assertEqual(self.module._parse_player_candidate(
            {'candidate': self.line['candidate'], 'sdpMLineIndex': 0}).sdp_m_line_index, 0)
