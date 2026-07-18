from unittest.mock import AsyncMock, patch

from sqlalchemy import select

from app.models.social import Connection, Platform
from app.models.user import User


async def _get_or_create_user(client, db_session, email: str, auth_header) -> User:
    await client.get("/socials/connections/", headers=auth_header(email))
    result = await db_session.execute(select(User).where(User.email == email))
    return result.scalar_one()


async def test_list_connections_excludes_tokens(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "owner@example.com", auth_header)

    connection = Connection(
        user_id=owner.id,
        platform=Platform.tiktok,
        external_user_id="ext-1",
        username="tiktoker",
        access_token="super-secret-access-token",
        refresh_token="super-secret-refresh-token",
    )
    db_session.add(connection)
    await db_session.commit()

    response = await client.get("/socials/connections/", headers=auth_header("owner@example.com"))

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert "access_token" not in data[0]
    assert "refresh_token" not in data[0]
    assert data[0]["platform"] == "tiktok"


async def test_disconnect_forbidden_for_non_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "owner2@example.com", auth_header)

    connection = Connection(
        user_id=owner.id, platform=Platform.tiktok, external_user_id="ext-2", access_token="secret"
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.delete(
        f"/socials/connections/{connection.id}/", headers=auth_header("someone-else@example.com")
    )
    assert response.status_code == 403


async def test_disconnect_succeeds_for_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "owner3@example.com", auth_header)

    connection = Connection(
        user_id=owner.id, platform=Platform.tiktok, external_user_id="ext-3", access_token="secret"
    )
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    with patch("app.routers.socials.tiktok_service.revoke", new=AsyncMock()):
        response = await client.delete(
            f"/socials/connections/{connection.id}/", headers=auth_header("owner3@example.com")
        )

    assert response.status_code == 204
    remaining = await db_session.execute(select(Connection).where(Connection.id == connection.id))
    assert remaining.scalar_one_or_none() is None


async def test_disconnect_unknown_id_returns_404(client, auth_header):
    response = await client.delete("/socials/connections/999999/", headers=auth_header("owner4@example.com"))
    assert response.status_code == 404


async def test_tiktok_initiate_returns_authorize_url(client, auth_header):
    response = await client.get(
        "/socials/connect/tiktok/initiate/", headers=auth_header("initiator@example.com")
    )
    assert response.status_code == 200
    assert "tiktok.com" in response.json()["authorize_url"]
    assert "state=" in response.json()["authorize_url"]


async def test_tiktok_callback_missing_params_redirects_with_error(client):
    response = await client.get("/socials/connect/tiktok/callback/", follow_redirects=False)
    assert response.status_code == 307
    assert "error=tiktok_failed" in response.headers["location"]


async def test_tiktok_callback_invalid_state_redirects_with_error(client):
    response = await client.get(
        "/socials/connect/tiktok/callback/",
        params={"code": "somecode", "state": "not-a-valid-state-token"},
        follow_redirects=False,
    )
    assert response.status_code == 307
    assert "error=tiktok_failed" in response.headers["location"]
