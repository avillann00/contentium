from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

from sqlalchemy import select

from app.models.social import Connection, Platform
from app.models.user import User


async def _get_or_create_user(client, db_session, email: str, auth_header) -> User:
    await client.get("/socials/connections/", headers=auth_header(email))
    result = await db_session.execute(select(User).where(User.email == email))
    return result.scalar_one()


async def test_youtube_initiate_returns_authorize_url(client, auth_header):
    response = await client.get(
        "/socials/connect/youtube/initiate/", headers=auth_header("initiator@example.com")
    )
    assert response.status_code == 200
    url = response.json()["authorize_url"]
    assert "accounts.google.com" in url
    assert "youtube.readonly" in url
    assert "state=" in url


async def test_youtube_callback_missing_params_redirects_with_error(client):
    response = await client.get("/socials/connect/youtube/callback/", follow_redirects=False)
    assert response.status_code == 307
    assert "error=youtube_failed" in response.headers["location"]


async def test_youtube_callback_invalid_state_redirects_with_error(client):
    response = await client.get(
        "/socials/connect/youtube/callback/",
        params={"code": "somecode", "state": "not-a-valid-state-token"},
        follow_redirects=False,
    )
    assert response.status_code == 307
    assert "error=youtube_failed" in response.headers["location"]


async def test_disconnect_calls_youtube_revoke(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "yt-owner@example.com", auth_header)

    connection = Connection(
        user_id=owner.id, platform=Platform.youtube, external_user_id="channel-1", access_token="secret"
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    with patch("app.routers.socials.youtube_service.revoke", new=AsyncMock()) as mock_revoke:
        response = await client.delete(
            f"/socials/connections/{connection.id}/", headers=auth_header("yt-owner@example.com")
        )

    assert response.status_code == 204
    mock_revoke.assert_awaited_once_with("secret")


async def test_stats_unsupported_for_non_youtube_platform(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "tiktok-owner@example.com", auth_header)

    connection = Connection(
        user_id=owner.id, platform=Platform.tiktok, external_user_id="tt-1", access_token="secret"
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/stats/", headers=auth_header("tiktok-owner@example.com")
    )
    assert response.status_code == 200
    assert response.json() == {"supported": False, "display_name": None, "avatar_url": None, "stats": None}


async def test_stats_forbidden_for_non_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "yt-owner2@example.com", auth_header)

    connection = Connection(
        user_id=owner.id, platform=Platform.youtube, external_user_id="channel-2", access_token="secret"
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/stats/", headers=auth_header("someone-else@example.com")
    )
    assert response.status_code == 403


async def test_stats_returns_live_youtube_data(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "yt-owner3@example.com", auth_header)

    connection = Connection(
        user_id=owner.id,
        platform=Platform.youtube,
        external_user_id="channel-3",
        access_token="valid-token",
        token_expiration=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    fake_info = {
        "channel_id": "channel-3",
        "title": "My Channel",
        "thumbnail_url": "https://example.com/avatar.jpg",
        "subscriber_count": 1234,
        "video_count": 56,
        "view_count": 789000,
    }
    with patch("app.routers.socials.youtube_service.fetch_channel_info", new=AsyncMock(return_value=fake_info)):
        response = await client.get(
            f"/socials/connections/{connection.id}/stats/", headers=auth_header("yt-owner3@example.com")
        )

    assert response.status_code == 200
    body = response.json()
    assert body["supported"] is True
    assert body["display_name"] == "My Channel"
    assert body["stats"] == {"subscribers": 1234, "videos": 56, "views": 789000}


async def test_stats_refreshes_expired_token_before_fetching(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "yt-owner4@example.com", auth_header)

    connection = Connection(
        user_id=owner.id,
        platform=Platform.youtube,
        external_user_id="channel-4",
        access_token="expired-token",
        refresh_token="refresh-me",
        token_expiration=datetime.now(timezone.utc) - timedelta(minutes=5),
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    fake_refresh = {"access_token": "new-access-token", "expires_in": 3600}
    fake_info = {
        "channel_id": "channel-4",
        "title": "Refreshed Channel",
        "thumbnail_url": None,
        "subscriber_count": 1,
        "video_count": 1,
        "view_count": 1,
    }
    with (
        patch("app.routers.socials.youtube_service.refresh_access_token", new=AsyncMock(return_value=fake_refresh)),
        patch("app.routers.socials.youtube_service.fetch_channel_info", new=AsyncMock(return_value=fake_info)),
    ):
        response = await client.get(
            f"/socials/connections/{connection.id}/stats/", headers=auth_header("yt-owner4@example.com")
        )

    assert response.status_code == 200
    assert response.json()["supported"] is True

    await db_session.refresh(connection)
    assert connection.access_token == "new-access-token"
    assert connection.token_expiration > datetime.now(timezone.utc)
