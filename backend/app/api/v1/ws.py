from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.core.cache import cache
from app.core.security import decode_access_token
from app.core.ws_manager import ws_manager
from app.db.database import SessionLocal
from app.models.models import Device, DeviceSettings, Farm, SensorReading, User
from app.services.telemetry_service import build_snapshot

router = APIRouter(tags=["WebSocket Live Stream"])


def _authorize_ws(device_uid: str, token: str, db: Session) -> Device | None:
    if not token:
        return None
    try:
        user_id = decode_access_token(token)
    except Exception:
        return None

    user = db.get(User, user_id)
    if not user:
        return None

    device = db.query(Device).filter(Device.device_uid == device_uid).first()
    if not device or not device.farm_id:
        return None

    farm = db.get(Farm, device.farm_id)
    if not farm or farm.user_id != user.id:
        return None
    return device


@router.websocket("/ws/devices/{device_uid}")
async def device_telemetry_ws(
    websocket: WebSocket,
    device_uid: str,
    token: str = Query(default=""),
):
    with SessionLocal() as db:
        device = _authorize_ws(device_uid, token, db)
        if not device:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        initial_snapshot = cache.get_json(f"sa360:telemetry:latest:{device.device_uid}")
        if initial_snapshot is None:
            latest = (
                db.query(SensorReading)
                .filter(SensorReading.device_id == device.id)
                .order_by(SensorReading.recorded_at.desc())
                .first()
            )
            cfg = device.settings or DeviceSettings(device_id=device.id)
            initial_snapshot = build_snapshot(device, latest, cfg)

    await ws_manager.connect(device_uid, websocket)
    try:
        await websocket.send_json(initial_snapshot)
        while True:
            # Keep connection alive; ignore client pings/messages
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(device_uid, websocket)
    except Exception:
        ws_manager.disconnect(device_uid, websocket)
