from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token, verify_password
from app.db.database import get_db
from app.models.models import Device, Farm, User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Require a valid JWT bearer token and return the authenticated User."""
    if not creds or creds.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    user_id = decode_access_token(creds.credentials)
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user


def get_owned_farm(
    farm_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Farm:
    """Ensure the requested farm belongs to the authenticated user (prevents IDOR)."""
    farm = db.get(Farm, farm_id)
    if not farm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found")
    if farm.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this farm")
    return farm


def get_owned_device(
    device_uid: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Device:
    """Ensure the requested device is paired to a farm owned by the authenticated user."""
    device = db.query(Device).filter(Device.device_uid == device_uid).first()
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    if not device.farm_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Device is not paired to your farm yet",
        )
    farm = db.get(Farm, device.farm_id)
    if not farm or farm.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this device",
        )
    return device


def verify_device_api_key(
    device_uid: str,
    x_device_key: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> Device:
    """Authenticate an ESP32 hardware device for HTTPS telemetry fallback ingestion."""
    device = db.query(Device).filter(Device.device_uid == device_uid).first()
    if not device or not x_device_key or not verify_password(x_device_key, device.device_api_key_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid device credentials",
        )
    return device
