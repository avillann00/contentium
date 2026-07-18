from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select

from app.config import get_settings
from app.deps import CurrentUser, DbSession
from app.models.social import Connection, Platform
from app.schemas.social import ConnectionOut, TikTokInitiateOut
from app.services.security import create_state_token, decode_state_token
from app.services.tiktok import TikTokOAuthService

router = APIRouter(prefix="/socials", tags=["socials"])
settings = get_settings()
tiktok_service = TikTokOAuthService()


@router.get("/connections/", response_model=list[ConnectionOut])
async def list_connections(current_user: CurrentUser, db: DbSession):
    result = await db.execute(select(Connection).where(Connection.user_id == current_user.id))
    return result.scalars().all()


@router.delete("/connections/{connection_id}/", status_code=status.HTTP_204_NO_CONTENT)
async def disconnect(connection_id: int, current_user: CurrentUser, db: DbSession):
    result = await db.execute(select(Connection).where(Connection.id == connection_id))
    connection = result.scalar_one_or_none()

    if connection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Connection not found")
    if connection.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your connection")

    if connection.platform == Platform.tiktok:
        await tiktok_service.revoke(connection.access_token)

    await db.delete(connection)
    await db.commit()


@router.get("/connect/tiktok/initiate/", response_model=TikTokInitiateOut)
async def tiktok_initiate(current_user: CurrentUser):
    state = create_state_token(current_user.id)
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
        user_id = decode_state_token(state)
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
