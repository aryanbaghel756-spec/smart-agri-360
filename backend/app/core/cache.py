import json
import threading
import time
from typing import Any, Dict, Optional, Tuple

from app.core.config import settings


class CacheClient:
    """
    Redis-first cache with automatic thread-safe in-memory TTL fallback.
    Uses real Redis when reachable on REDIS_URL, and falls back gracefully
    when a local Redis daemon is unavailable so offline/college demos keep running.
    """

    def __init__(self, max_mem_entries: int = 2000) -> None:
        self._lock = threading.Lock()
        self._mem: Dict[str, Tuple[float, str]] = {}
        self._max_mem_entries = max_mem_entries
        self._redis = None
        self._redis_connected = False
        self.hits = 0
        self.misses = 0
        self.connect()

    def _prune_mem_locked(self, now: float) -> None:
        expired = [k for k, (exp, _) in self._mem.items() if now >= exp]
        for k in expired:
            del self._mem[k]
        while len(self._mem) >= self._max_mem_entries:
            oldest_key = next(iter(self._mem))
            del self._mem[oldest_key]

    def connect(self) -> bool:
        if not settings.redis_enabled:
            self._redis = None
            self._redis_connected = False
            return False
        try:
            import redis

            client = redis.Redis.from_url(
                settings.redis_url,
                decode_responses=True,
                socket_connect_timeout=0.5,
                socket_timeout=0.5,
            )
            client.ping()
            self._redis = client
            self._redis_connected = True
            return True
        except Exception:
            self._redis = None
            self._redis_connected = False
            return False

    @property
    def backend_name(self) -> str:
        return "redis" if self._redis_connected else "memory_fallback"

    @property
    def is_redis_connected(self) -> bool:
        return self._redis_connected

    def get_json(self, key: str) -> Optional[Any]:
        raw: Optional[str] = None
        if self._redis_connected and self._redis is not None:
            try:
                raw = self._redis.get(key)
            except Exception:
                self._redis_connected = False

        if raw is None and not self._redis_connected:
            with self._lock:
                entry = self._mem.get(key)
                if entry:
                    exp, val = entry
                    if time.monotonic() < exp:
                        raw = val
                    else:
                        del self._mem[key]

        if raw is None:
            with self._lock:
                self.misses += 1
            return None

        with self._lock:
            self.hits += 1
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None

    def set_json(self, key: str, value: Any, ttl_seconds: int = 30) -> None:
        encoded = json.dumps(value)
        if self._redis_connected and self._redis is not None:
            try:
                self._redis.setex(key, ttl_seconds, encoded)
                return
            except Exception:
                self._redis_connected = False

        now = time.monotonic()
        with self._lock:
            if len(self._mem) >= self._max_mem_entries:
                self._prune_mem_locked(now)
            self._mem[key] = (now + ttl_seconds, encoded)

    def delete(self, key: str) -> None:
        if self._redis_connected and self._redis is not None:
            try:
                self._redis.delete(key)
            except Exception:
                self._redis_connected = False

        with self._lock:
            self._mem.pop(key, None)

    def incr_with_ttl(self, key: str, ttl_seconds: int = 60) -> int:
        if self._redis_connected and self._redis is not None:
            try:
                pipe = self._redis.pipeline()
                pipe.incr(key)
                pipe.expire(key, ttl_seconds, nx=True)
                count, _ = pipe.execute()
                return int(count)
            except Exception:
                self._redis_connected = False

        now = time.monotonic()
        with self._lock:
            entry = self._mem.get(key)
            if entry and now < entry[0]:
                exp, val = entry
                next_val = int(val) + 1
                self._mem[key] = (exp, str(next_val))
                return next_val
            self._mem[key] = (now + ttl_seconds, "1")
            return 1


cache = CacheClient()
