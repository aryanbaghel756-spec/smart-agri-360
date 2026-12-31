import re

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user
from app.core.security import (
    auth_rate_limiter,
    create_access_token,
    hash_password,
    verify_password,
)
from app.db.database import get_db
from app.models.models import Farm, User
from app.schemas.schemas import (
    AuthResponse,
    LoginRequest,
    OtpSendRequest,
    OtpSendResponse,
    OtpVerifyLoginRequest,
    OtpVerifyRegisterRequest,
    Password2FaStartRequest,
    RegisterRequest,
    UserProfileOut,
)
from app.services.otp_service import (
    issue_email_otp,
    normalize_email,
    normalize_phone,
    verify_and_consume_email_otp,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _normalize_username(raw: str | None) -> str | None:
    if not raw or not raw.strip():
        return None
    cleaned = re.sub(r"[^a-zA-Z0-9_.]", "", raw.strip().lstrip("@")).lower()
    return cleaned or None


def _build_user_profile(user: User, farm: Farm) -> UserProfileOut:
    return UserProfileOut(
        id=user.id,
        full_name=user.full_name,
        username=user.username,
        phone=user.phone,
        email=user.email,
        preferred_lang=user.preferred_lang,
        farm_id=farm.id,
        farm_name=farm.name,
        location=farm.location,
    )


def _find_user_by_phone(db: Session, raw_phone: str) -> User | None:
    stripped = raw_phone.strip()
    user = db.query(User).filter(User.phone == stripped).first()
    if user:
        return user
    try:
        norm = normalize_phone(stripped)
    except HTTPException:
        return None
    return db.query(User).filter(User.phone == norm).first()


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    cleaned = identifier.strip()
    if "@" in cleaned:
        by_email = db.query(User).filter(User.email == cleaned.lower()).first()
        if by_email:
            return by_email
    uname = _normalize_username(cleaned)
    if uname:
        by_uname = db.query(User).filter(func.lower(User.username) == uname).first()
        if by_uname:
            return by_uname
    by_phone = _find_user_by_phone(db, cleaned)
    if by_phone:
        return by_phone
    # Support logging in with a unique registered farmer name if no username was set
    name_matches = db.query(User).filter(func.lower(User.full_name) == cleaned.lower()).all()
    if len(name_matches) == 1:
        return name_matches[0]
    return None


def _ensure_primary_farm(db: Session, user: User) -> Farm:
    farm = db.query(Farm).filter(Farm.user_id == user.id).first()
    if not farm:
        farm = Farm(user_id=user.id, name="Primary Farm", location="India")
        db.add(farm)
        db.commit()
        db.refresh(farm)
    return farm


@router.post("/otp/request", response_model=OtpSendResponse)
def request_email_otp(
    payload: OtpSendRequest, request: Request, db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else "unknown"
    norm_email = normalize_email(payload.email)
    auth_rate_limiter.check(f"otp_req:{client_ip}:{norm_email}")

    existing = db.query(User).filter(User.email == norm_email).first()
    if payload.purpose == "login" and not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No farmer account found with this email address. Please register first.",
        )
    if payload.purpose == "register" and existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email address is already registered. Please sign in.",
        )

    masked = issue_email_otp(norm_email, payload.purpose)
    return OtpSendResponse(
        message="6-digit verification OTP sent to your email address",
        masked_email=masked,
        expires_in_sec=settings.otp_ttl_seconds,
        delivery_channel="gmail_smtp",
    )


@router.post("/login-2fa/start")
def start_password_2fa_login(
    payload: Password2FaStartRequest, request: Request, db: Session = Depends(get_db)
):
    """Verify password first, then dispatch a real 6-digit OTP to the account's Gmail."""
    client_ip = request.client.host if request.client else "unknown"
    auth_rate_limiter.check(f"2fa_start:{client_ip}:{payload.identifier.strip().lower()}")

    user = _find_user_by_identifier(db, payload.identifier)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/phone or password",
        )
    if not user.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This legacy account has no verified email address. Please register a new account with your Gmail.",
        )

    masked = issue_email_otp(user.email, "login")
    return {
        "message": "Password verified. 6-digit OTP sent to your registered email.",
        "email": user.email,
        "masked_email": masked,
        "expires_in_sec": settings.otp_ttl_seconds,
        "delivery_channel": "gmail_smtp",
    }


@router.post("/otp/verify-login", response_model=AuthResponse)
def verify_email_otp_login(
    payload: OtpVerifyLoginRequest, request: Request, db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else "unknown"
    norm_email = normalize_email(payload.email)
    auth_rate_limiter.check(f"otp_verify:{client_ip}:{norm_email}")

    verify_and_consume_email_otp(norm_email, "login", payload.otp)

    user = db.query(User).filter(User.email == norm_email).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Farmer account not found",
        )

    farm = _ensure_primary_farm(db, user)
    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_build_user_profile(user, farm))


@router.post("/otp/verify-register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def verify_email_otp_register(
    payload: OtpVerifyRegisterRequest, request: Request, db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else "unknown"
    norm_email = normalize_email(payload.email)
    norm_phone = normalize_phone(payload.phone)
    auth_rate_limiter.check(f"otp_reg:{client_ip}:{norm_email}")

    if db.query(User).filter(User.email == norm_email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists",
        )
    if _find_user_by_phone(db, norm_phone):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this mobile number already exists",
        )

    norm_username = _normalize_username(payload.username)
    if norm_username and db.query(User).filter(func.lower(User.username) == norm_username).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This Farmer Username is already taken",
        )

    verify_and_consume_email_otp(norm_email, "register", payload.otp)

    user = User(
        full_name=payload.full_name.strip(),
        username=norm_username,
        phone=norm_phone,
        email=norm_email,
        password_hash=hash_password(payload.password),
        preferred_lang=payload.preferred_lang,
    )
    db.add(user)
    db.flush()

    farm = Farm(
        user_id=user.id,
        name=payload.farm_name.strip(),
        location=payload.location.strip() or "India",
    )
    db.add(farm)
    db.commit()
    db.refresh(user)
    db.refresh(farm)

    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_build_user_profile(user, farm))


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = request.client.host if request.client else "unknown"
    auth_rate_limiter.check(f"reg:{client_ip}")

    norm_phone = normalize_phone(payload.phone)
    if _find_user_by_phone(db, norm_phone):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number already exists",
        )

    norm_email = normalize_email(payload.email) if payload.email else None
    if norm_email and db.query(User).filter(User.email == norm_email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists",
        )

    norm_username = _normalize_username(payload.username)
    if norm_username and db.query(User).filter(func.lower(User.username) == norm_username).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This Farmer Username is already taken",
        )

    user = User(
        full_name=payload.full_name.strip(),
        username=norm_username,
        phone=norm_phone,
        email=norm_email,
        password_hash=hash_password(payload.password),
        preferred_lang=payload.preferred_lang,
    )
    db.add(user)
    db.flush()

    farm = Farm(
        user_id=user.id,
        name=payload.farm_name.strip(),
        location=payload.location.strip() or "India",
    )
    db.add(farm)
    db.commit()
    db.refresh(user)
    db.refresh(farm)

    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_build_user_profile(user, farm))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = request.client.host if request.client else "unknown"
    auth_rate_limiter.check(f"login:{client_ip}:{payload.phone.strip()}")

    user = _find_user_by_identifier(db, payload.phone)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    farm = _ensure_primary_farm(db, user)
    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_build_user_profile(user, farm))


@router.get("/me", response_model=UserProfileOut)
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    farm = _ensure_primary_farm(db, user)
    return _build_user_profile(user, farm)
