from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import threading
import time
from typing import Deque, Dict

import bcrypt
from fastapi import HTTPException, status
import jwt

from app.core.config import settings


def hash_password(password: str) -> str:
    """Hash a plaintext password or device secret using bcrypt."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a plaintext password or device secret against its bcrypt hash."""
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(subject: str, expires_minutes: int | None = None) -> str:
    """Create a signed HS256 JWT access token."""
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=expires_minutes or settings.jwt_access_expire_minutes
    )
    payload = {"sub": subject, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> str:
    """Decode and validate a JWT access token, returning the subject (user_id)."""
    try:
        payload = jwt.decode(
            token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
        )
        sub = payload.get("sub")
        if not sub:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token",
            )
        return str(sub)
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired, please log in again",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
        ) from exc


class SlidingWindowRateLimiter:
    """Rate limiter backed by Redis when connected, with in-memory fallback."""

    def __init__(self, max_requests: int = 10, window_seconds: int = 60, max_buckets: int = 5000) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_buckets = max_buckets
        self._lock = threading.Lock()
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        from app.core.cache import cache

        if cache.is_redis_connected:
            count = cache.incr_with_ttl(f"sa360:ratelimit:{key}", self.window_seconds)
            if count > self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please wait a minute and retry.",
                )
            return

        now = time.monotonic()
        with self._lock:
            if len(self._hits) >= self.max_buckets:
                stale = [
                    k for k, q in self._hits.items()
                    if not q or (now - q[-1] > self.window_seconds)
                ]
                for k in stale:
                    del self._hits[k]
            bucket = self._hits[key]
            while bucket and now - bucket[0] > self.window_seconds:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please wait a minute and retry.",
                )
            bucket.append(now)


auth_rate_limiter = SlidingWindowRateLimiter(max_requests=15, window_seconds=60)
ai_scan_rate_limiter = SlidingWindowRateLimiter(max_requests=12, window_seconds=60)
