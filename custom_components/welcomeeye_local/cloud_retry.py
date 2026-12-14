"""Small, bounded retry hints shared by cloud transports; no network I/O."""
import asyncio
from email.utils import parsedate_to_datetime
import errno
import math
import socket
import ssl
import time

MAX_RETRY_AFTER = 86400
RETRY_AFTER_TOO_LONG = -1


def retry_after_seconds(value, *, now=None):
    """Keep only a delay; an excessive server delay forbids an early retry."""
    if not isinstance(value, str) or not 1 <= len(value) <= 128:
        return None
    if value.isascii() and value.isdecimal():
        delay = int(value)
    else:
        try:
            stamp = parsedate_to_datetime(value)
            if stamp.tzinfo is None:
                return None
            delay = max(0, math.ceil(stamp.timestamp() - (time.time() if now is None else now)))
        except (ValueError, TypeError, OverflowError):
            return None
    return delay if delay <= MAX_RETRY_AFTER else RETRY_AFTER_TOO_LONG


def transient_transport_error(exc):
    """Recognize socket failures, excluding TLS, parsing and local I/O errors."""
    import aiohttp

    if isinstance(exc, (ssl.SSLError, aiohttp.ClientSSLError,
                        aiohttp.ServerFingerprintMismatch)):
        return False
    if isinstance(exc, (TimeoutError, ConnectionError, asyncio.IncompleteReadError, socket.gaierror,
                        aiohttp.ClientConnectionError)):
        return True
    return isinstance(exc, OSError) and exc.errno in {
        errno.ECONNABORTED, errno.ECONNREFUSED, errno.ECONNRESET,
        errno.EHOSTUNREACH, errno.ENETDOWN, errno.ENETRESET,
        errno.ENETUNREACH, errno.ETIMEDOUT, errno.EPIPE,
    }


def fcm_retry_failure(exc, receiver):
    """Classify temporary transport errors for both Google push clients."""
    from .v1_cloud_fcm import FCMError
    if isinstance(exc, FCMError):
        if exc.reason in ('connect_timeout', 'login_timeout', 'heartbeat_timeout',
                          'http_timeout', 'registration_timeout', 'server_closed'):
            return exc.reason, None
        if exc.reason == 'http_rejected' and receiver is not None:
            values = receiver.diagnostics()
            status = values.get('http_status')
            if type(status) is int and (status == 429 or 500 <= status <= 599):
                delay = values.get('retry_after_seconds')
                if delay == RETRY_AFTER_TOO_LONG:
                    return None, None
                return 'http_rejected', (delay if type(delay) is int
                                         and 0 <= delay <= MAX_RETRY_AFTER else None)
        # These wrappers include TLS/parse/storage failures too. Require
        # a genuine socket/timeout cause rather than trusting the label.
        if exc.reason in ('connection_failed', 'registration_failed'):
            cause = exc.__cause__ or exc.__context__
            if cause is not None and transient_transport_error(cause):
                return 'connection_failed', None
        return None, None
    if isinstance(exc, asyncio.IncompleteReadError) or transient_transport_error(exc):
        return ('request_timeout' if isinstance(exc, TimeoutError)
                else 'connection_failed'), None
    return None, None
