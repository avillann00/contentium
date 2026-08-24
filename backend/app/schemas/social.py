from datetime import date, datetime
from typing import Literal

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


class YouTubeInitiateOut(BaseModel):
    authorize_url: str


class ConnectionStatsOut(BaseModel):
    supported: bool
    display_name: str | None = None
    avatar_url: str | None = None
    stats: dict[str, int | None] | None = None


class ConnectionStatOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    snapshot_date: date
    stats: dict[str, int | None]


class InsightOut(BaseModel):
    id: str
    tone: Literal["positive", "neutral", "info"]
    message: str


class ForecastPointOut(BaseModel):
    snapshot_date: date
    value: float
    tier: Literal["naive", "model"]
    confidence: float | None


class MetricForecastOut(BaseModel):
    metric: str
    points: list[ForecastPointOut]
