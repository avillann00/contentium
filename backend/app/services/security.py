from datetime import datetime, timedelta, timezone

import jwt
from passlib.context import CryptContext

from app.config import get_settings

settings = get_settings()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

STATE_TOKEN_PURPOSE = "tiktok_connect"


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return pwd_context.verify(password, hashed)


def create_state_token(user_id: int) -> str:
    payload = {
        "user_id": user_id,
        "purpose": STATE_TOKEN_PURPOSE,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=10),
    }
    return jwt.encode(payload, settings.nextauth_secret, algorithm="HS256")


def decode_state_token(token: str) -> int:
    payload = jwt.decode(token, settings.nextauth_secret, algorithms=["HS256"])
    if payload.get("purpose") != STATE_TOKEN_PURPOSE:
        raise ValueError("Invalid state token purpose")
    return int(payload["user_id"])
