import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select

from app.config import get_settings
from app.deps import CurrentUser, DbSession
from app.ml.features import METRICS, SnapshotRow
from app.ml.predict import get_forecast
from app.models.social import Connection, ConnectionStat, Platform
from app.schemas.social import (
    ConnectionOut,
    ConnectionStatOut,
    ConnectionStatsOut,
    InsightOut,
    MetricForecastOut,
    TikTokInitiateOut,
    YouTubeInitiateOut,
)
from app.services.insights import generate_insights
from app.services.security import create_state_token, decode_state_token
from app.services.snapshots import capture_snapshot_if_needed
from app.services.tiktok import TikTokOAuthService
from app.services.youtube import YouTubeOAuthService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/socials", tags=["socials"])
settings = get_settings()
tiktok_service = TikTokOAuthService()
youtube_service = YouTubeOAuthService()


async def _get_owned_connection(db: DbSession, connection_id: int, user_id: int) -> Connection:
    result = await db.execute(select(Connection).where(Connection.id == connection_id))
    connection = result.scalar_one_or_none()

    if connection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Connection not found")
    if connection.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your connection")

    return connection


async def _get_snapshot_history(db: DbSession, connection_id: int) -> list[SnapshotRow]:
    result = await db.execute(
        select(ConnectionStat)
        .where(ConnectionStat.connection_id == connection_id)
        .order_by(ConnectionStat.snapshot_date.asc())
    )
    rows = result.scalars().all()
    return [{"snapshot_date": row.snapshot_date, "stats": row.stats} for row in rows]


@router.get("/connections/", response_model=list[ConnectionOut])
async def list_connections(current_user: CurrentUser, db: DbSession):
    result = await db.execute(select(Connection).where(Connection.user_id == current_user.id))
    return result.scalars().all()


@router.delete("/connections/{connection_id}/", status_code=status.HTTP_204_NO_CONTENT)
async def disconnect(connection_id: int, current_user: CurrentUser, db: DbSession):
    connection = await _get_owned_connection(db, connection_id, current_user.id)

    if connection.platform == Platform.tiktok:
        await tiktok_service.revoke(connection.access_token)
    elif connection.platform == Platform.youtube:
        await youtube_service.revoke(connection.access_token)

    await db.delete(connection)
    await db.commit()


@router.get("/connections/{connection_id}/stats/", response_model=ConnectionStatsOut)
async def connection_stats(connection_id: int, current_user: CurrentUser, db: DbSession):
    connection = await _get_owned_connection(db, connection_id, current_user.id)

    if connection.platform != Platform.youtube:
        return ConnectionStatsOut(supported=False)

    if connection.token_expiration and connection.token_expiration <= datetime.now(timezone.utc):
        try:
            refreshed = await youtube_service.refresh_access_token(connection.refresh_token)
        except Exception:
            logger.exception("Failed to refresh YouTube token for connection %s", connection.id)
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Failed to refresh YouTube token")

        connection.access_token = refreshed["access_token"]
        expires_in = refreshed.get("expires_in")
        connection.token_expiration = (
            datetime.now(timezone.utc) + timedelta(seconds=expires_in) if expires_in else None
        )
        await db.commit()

    try:
        info = await youtube_service.fetch_channel_info(connection.access_token)
    except Exception:
        logger.exception("Failed to fetch YouTube stats for connection %s", connection.id)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Failed to fetch YouTube stats")

    stats_payload = {
        "subscribers": info["subscriber_count"],
        "videos": info["video_count"],
        "views": info["view_count"],
    }

    try:
        await capture_snapshot_if_needed(db, connection.id, stats_payload)
    except Exception:
        # Snapshot capture is best-effort — never let it break the live-stats response.
        logger.exception("Failed to capture stat snapshot for connection %s", connection.id)

    return ConnectionStatsOut(
        supported=True,
        display_name=info["title"],
        avatar_url=info["thumbnail_url"],
        stats=stats_payload,
    )


@router.get("/connections/{connection_id}/history/", response_model=list[ConnectionStatOut])
async def connection_history(connection_id: int, current_user: CurrentUser, db: DbSession):
    await _get_owned_connection(db, connection_id, current_user.id)

    result = await db.execute(
        select(ConnectionStat)
        .where(ConnectionStat.connection_id == connection_id)
        .order_by(ConnectionStat.snapshot_date.asc())
    )
    return result.scalars().all()


@router.get("/connections/{connection_id}/insights/", response_model=list[InsightOut])
async def connection_insights(connection_id: int, current_user: CurrentUser, db: DbSession):
    if not current_user.is_pro:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Pro subscription required")

    await _get_owned_connection(db, connection_id, current_user.id)
    history = await _get_snapshot_history(db, connection_id)
    current_stats = history[-1]["stats"] if history else {}

    return generate_insights(current_stats, history)


@router.get("/connections/{connection_id}/forecast/", response_model=list[MetricForecastOut])
async def connection_forecast(connection_id: int, current_user: CurrentUser, db: DbSession):
    if not current_user.is_pro:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Pro subscription required")

    await _get_owned_connection(db, connection_id, current_user.id)
    history = await _get_snapshot_history(db, connection_id)

    return [MetricForecastOut(metric=metric, points=get_forecast(history, metric)) for metric in METRICS]


@router.get("/connect/tiktok/initiate/", response_model=TikTokInitiateOut)
async def tiktok_initiate(current_user: CurrentUser):
    state = create_state_token(current_user.id, purpose="tiktok_connect")
    return TikTokInitiateOut(authorize_url=tiktok_service.build_authorize_url(state))


@router.get("/connect/tiktok/callback/")
async def tiktok_callback(db: DbSession, code: str | None = None, state: str | None = None):
    """Unauthenticated by design: TikTok redirects the user's browser here directly,
    so there's no bearer token available. The signed `state` value (minted in
    tiktok_initiate) is what recovers which user is connecting."""
    connections_page = f"{settings.frontend_url}/dashboard/profile/connections"

    if not code or not state:
        return RedirectResponse(f"{connections_page}?error=tiktok_failed")

    try:
        user_id = decode_state_token(state, expected_purpose="tiktok_connect")
    except Exception:
        return RedirectResponse(f"{connections_page}?error=tiktok_failed")

    try:
        token_data = await tiktok_service.exchange_code(code)
        access_token = token_data["access_token"]
        refresh_token = token_data.get("refresh_token")
        expires_in = token_data.get("expires_in")

        user_info = await tiktok_service.fetch_user_info(access_token)
        info = user_info.get("data", {}).get("user", {})
        external_user_id = info.get("open_id")
        if not external_user_id:
            raise ValueError("TikTok did not return an open_id")
    except Exception:
        logger.exception("TikTok OAuth callback failed")
        return RedirectResponse(f"{connections_page}?error=tiktok_failed")

    token_expiration = (
        datetime.now(timezone.utc) + timedelta(seconds=expires_in) if expires_in else None
    )

    result = await db.execute(
        select(Connection).where(
            Connection.platform == Platform.tiktok,
            Connection.external_user_id == external_user_id,
        )
    )
    connection = result.scalar_one_or_none()
    if connection is None:
        connection = Connection(platform=Platform.tiktok, external_user_id=external_user_id)
        db.add(connection)

    connection.user_id = user_id
    connection.username = info.get("display_name")
    connection.avatar_url = info.get("avatar_url")
    connection.access_token = access_token
    connection.refresh_token = refresh_token
    connection.token_expiration = token_expiration

    await db.commit()

    return RedirectResponse(f"{connections_page}?connected=tiktok")


@router.get("/connect/youtube/initiate/", response_model=YouTubeInitiateOut)
async def youtube_initiate(current_user: CurrentUser):
    state = create_state_token(current_user.id, purpose="youtube_connect")
    return YouTubeInitiateOut(authorize_url=youtube_service.build_authorize_url(state))


@router.get("/connect/youtube/callback/")
async def youtube_callback(db: DbSession, code: str | None = None, state: str | None = None):
    """Unauthenticated by design, same reasoning as the TikTok callback: Google
    redirects the user's browser here directly, so the signed `state` value is
    what recovers which user is connecting."""
    connections_page = f"{settings.frontend_url}/dashboard/profile/connections"

    if not code or not state:
        return RedirectResponse(f"{connections_page}?error=youtube_failed")

    try:
        user_id = decode_state_token(state, expected_purpose="youtube_connect")
    except Exception:
        return RedirectResponse(f"{connections_page}?error=youtube_failed")

    try:
        token_data = await youtube_service.exchange_code(code)
        access_token = token_data["access_token"]
        refresh_token = token_data.get("refresh_token")
        expires_in = token_data.get("expires_in")

        info = await youtube_service.fetch_channel_info(access_token)
        external_user_id = info.get("channel_id")
        if not external_user_id:
            raise ValueError("YouTube did not return a channel id")
    except Exception:
        logger.exception("YouTube OAuth callback failed")
        return RedirectResponse(f"{connections_page}?error=youtube_failed")

    token_expiration = (
        datetime.now(timezone.utc) + timedelta(seconds=expires_in) if expires_in else None
    )

    result = await db.execute(
        select(Connection).where(
            Connection.platform == Platform.youtube,
            Connection.external_user_id == external_user_id,
        )
    )
    connection = result.scalar_one_or_none()
    if connection is None:
        connection = Connection(platform=Platform.youtube, external_user_id=external_user_id)
        db.add(connection)

    connection.user_id = user_id
    connection.username = info.get("title")
    connection.avatar_url = info.get("thumbnail_url")
    connection.access_token = access_token
    # Google only returns a refresh_token on first consent; don't overwrite a
    # previously stored one with None on reconnect.
    if refresh_token:
        connection.refresh_token = refresh_token
    connection.token_expiration = token_expiration

    await db.commit()

    return RedirectResponse(f"{connections_page}?connected=youtube")
