from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.social import Platform


class ConnectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    external_user_id: str
    platform: Platform
    username: str | None
    profile_url: str | None
    avatar_url: str | None
    token_expiration: datetime | None
    created_at: datetime
    updated_at: datetime


class TikTokInitiateOut(BaseModel):
    authorize_url: str
