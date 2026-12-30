from email.message import EmailMessage
import hashlib
import hmac
import logging
import re
import secrets
import smtplib
import ssl
import time

from fastapi import HTTPException, status

from app.core.cache import cache
from app.core.config import settings

logger = logging.getLogger(__name__)

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


def normalize_phone(phone: str) -> str:
    """Normalize phone numbers cleanly (keep leading + and digits only)."""
    cleaned = re.sub(r"[\s\-()]+", "", phone.strip())
    if not cleaned.startswith("+") and len(cleaned) == 10 and cleaned.isdigit():
        cleaned = f"+91{cleaned}"
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 10 or len(digits) > 15:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please enter a valid 10-digit mobile number (e.g. +919876543210)",
        )
    return cleaned if cleaned.startswith("+") else f"+{digits}"


def normalize_email(email: str) -> str:
    cleaned = email.strip().lower()
    if not EMAIL_REGEX.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please enter a valid email address (e.g. name@gmail.com)",
        )
    return cleaned


def mask_email(email: str) -> str:
    local, _, domain = email.partition("@")
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + "•" * min(4, len(local) - 2) + local[-1]
    return f"{masked_local}@{domain}"


def _hash_otp(email: str, purpose: str, otp: str) -> str:
    raw = f"{settings.jwt_secret_key}:{purpose}:{email}:{otp}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _cache_key(email: str, purpose: str) -> str:
    return f"sa360:email_otp:{purpose}:{email}"


def _send_email_smtp(recipient_email: str, code: str, purpose: str) -> None:
    """Send a real 6-digit OTP email via configured SMTP (Gmail App Password)."""
    smtp_user = settings.smtp_user.strip()
    smtp_password = settings.smtp_password.replace(" ", "").strip()

    if not smtp_user or not smtp_password:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gmail SMTP credentials are not configured in backend/.env. "
                "Add SMTP_USER (your Gmail) and SMTP_PASSWORD (16-char Google App Password) and restart backend."
            ),
        )

    action_label = "Sign In" if purpose == "login" else "Account Verification"
    msg = EmailMessage()
    msg["Subject"] = f"{code} is your Smart Agri 360 {action_label} OTP"
    msg["From"] = f"{settings.smtp_from_name} <{smtp_user}>"
    msg["To"] = recipient_email

    msg.set_content(
        f"Smart Agri 360 - {action_label}\n\n"
        f"Your 6-digit verification code is: {code}\n"
        f"This code expires in {settings.otp_ttl_seconds // 60} minutes.\n\n"
        f"If you did not request this code, please ignore this email."
    )
    msg.add_alternative(
        f"""
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;">
          <div style="font-size:18px;font-weight:700;color:#15803d;">Smart Agri 360</div>
          <p style="margin-top:8px;color:#334155;font-size:14px;">Use this 6-digit verification code for <strong>{action_label}</strong>:</p>
          <div style="margin:20px 0;padding:16px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#0f172a;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;">{code}</div>
          <p style="color:#64748b;font-size:12px;">Valid for {settings.otp_ttl_seconds // 60} minutes. Never share this code with anyone.</p>
        </div>
        """,
        subtype="html",
    )

    try:
        context = ssl.create_default_context()
        if settings.smtp_port == 465:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, context=context, timeout=15) as server:
                server.login(smtp_user, smtp_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
                server.ehlo()
                server.starttls(context=context)
                server.login(smtp_user, smtp_password)
                server.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        logger.error("SMTP authentication failed for %s: %s", smtp_user, exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gmail SMTP authentication failed. Verify SMTP_USER and 16-character Google App Password.",
        ) from exc
    except Exception as exc:
        logger.error("SMTP delivery failed to %s: %s", mask_email(recipient_email), exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send OTP email via SMTP: {exc}",
        ) from exc


def issue_email_otp(email: str, purpose: str) -> str:
    """Generate a cryptographic 6-digit OTP, store its salted hash with TTL, and email it."""
    norm = normalize_email(email)
    key = _cache_key(norm, purpose)

    existing = cache.get_json(key)
    now_ts = time.time()
    if existing and (now_ts - float(existing.get("issued_at", 0))) < settings.otp_resend_cooldown_seconds:
        wait_sec = int(settings.otp_resend_cooldown_seconds - (now_ts - float(existing["issued_at"])))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {max(1, wait_sec)}s before requesting another OTP.",
        )

    code = str(secrets.randbelow(900000) + 100000)
    # Send email FIRST so cache isn't polluted if SMTP fails or isn't configured yet
    _send_email_smtp(norm, code, purpose)

    payload = {
        "otp_hash": _hash_otp(norm, purpose, code),
        "attempts": 0,
        "issued_at": now_ts,
        "purpose": purpose,
    }
    cache.set_json(key, payload, ttl_seconds=settings.otp_ttl_seconds)
    return mask_email(norm)


def verify_and_consume_email_otp(email: str, purpose: str, otp: str) -> str:
    """Verify a single-use 6-digit Email OTP using constant-time compare with lockout."""
    norm = normalize_email(email)
    key = _cache_key(norm, purpose)
    record = cache.get_json(key)

    if not record:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="OTP expired or not requested. Please request a new OTP email.",
        )

    attempts = int(record.get("attempts", 0))
    if attempts >= settings.otp_max_attempts:
        cache.delete(key)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many wrong OTP attempts. Please request a fresh OTP.",
        )

    expected_hash = str(record.get("otp_hash", ""))
    candidate_hash = _hash_otp(norm, purpose, otp.strip())

    if not hmac.compare_digest(expected_hash, candidate_hash):
        attempts += 1
        if attempts >= settings.otp_max_attempts:
            cache.delete(key)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many wrong OTP attempts. Code invalidated.",
            )
        remaining_ttl = max(30, int(settings.otp_ttl_seconds - (time.time() - float(record.get("issued_at", time.time())))))
        record["attempts"] = attempts
        cache.set_json(key, record, ttl_seconds=remaining_ttl)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid OTP code ({settings.otp_max_attempts - attempts} attempts remaining)",
        )

    cache.delete(key)
    return norm
