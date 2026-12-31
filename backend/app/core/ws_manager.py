import asyncio
from collections import defaultdict
import threading
from typing import Any, Dict, Optional, Set

from fastapi import WebSocket


class ConnectionManager:
    """Thread-safe WebSocket manager for pushing live device telemetry to authorized browsers."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._connections: Dict[str, Set[WebSocket]] = defaultdict(set)
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def connect(self, device_uid: str, websocket: WebSocket) -> None:
        await websocket.accept()
        with self._lock:
            self._connections[device_uid].add(websocket)

    def disconnect(self, device_uid: str, websocket: WebSocket) -> None:
        with self._lock:
            conns = self._connections.get(device_uid)
            if conns and websocket in conns:
                conns.remove(websocket)
                if not conns:
                    del self._connections[device_uid]

    async def broadcast(self, device_uid: str, payload: Dict[str, Any]) -> None:
        with self._lock:
            conns = list(self._connections.get(device_uid, ()))
        for ws in conns:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(device_uid, ws)

    def broadcast_sync(self, device_uid: str, payload: Dict[str, Any]) -> None:
        """Called safely from sync endpoints or background COM6/MQTT threads."""
        with self._lock:
            has_clients = bool(self._connections.get(device_uid))
        if not has_clients or self._loop is None:
            return
        try:
            running = asyncio.get_running_loop()
            if running is self._loop:
                running.create_task(self.broadcast(device_uid, payload))
                return
        except RuntimeError:
            pass

        if self._loop.is_running():
            asyncio.run_coroutine_threadsafe(self.broadcast(device_uid, payload), self._loop)


ws_manager = ConnectionManager()
