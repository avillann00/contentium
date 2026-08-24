from datetime import date
from unittest.mock import AsyncMock, patch

from sqlalchemy import select

from app.models.social import Connection, ConnectionStat, Platform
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


async def test_history_unknown_connection_returns_404(client, auth_header):
    response = await client.get("/socials/connections/999999/history/", headers=auth_header("hist-owner@example.com"))
    assert response.status_code == 404


async def test_history_forbidden_for_non_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "hist-owner2@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="hist-1", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/history/", headers=auth_header("someone-else2@example.com")
    )
    assert response.status_code == 403


async def test_history_empty_for_connection_with_no_snapshots(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "hist-owner3@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="hist-2", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/history/", headers=auth_header("hist-owner3@example.com")
    )
    assert response.status_code == 200
    assert response.json() == []


async def test_history_returns_snapshots_ordered_ascending(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "hist-owner4@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="hist-3", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    db_session.add_all([
        ConnectionStat(connection_id=connection.id, snapshot_date=date(2026, 8, 22), stats={"subscribers": 110}),
        ConnectionStat(connection_id=connection.id, snapshot_date=date(2026, 8, 20), stats={"subscribers": 100}),
        ConnectionStat(connection_id=connection.id, snapshot_date=date(2026, 8, 21), stats={"subscribers": 105}),
    ])
    await db_session.commit()

    response = await client.get(
        f"/socials/connections/{connection.id}/history/", headers=auth_header("hist-owner4@example.com")
    )
    assert response.status_code == 200
    dates = [row["snapshot_date"] for row in response.json()]
    assert dates == ["2026-08-20", "2026-08-21", "2026-08-22"]


async def test_insights_forbidden_for_non_pro_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "insights-free@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="insights-1", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/insights/", headers=auth_header("insights-free@example.com")
    )
    assert response.status_code == 403


async def test_insights_returns_list_for_pro_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "insights-pro@example.com", auth_header)
    owner.is_pro = True
    await db_session.commit()

    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="insights-2", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/insights/", headers=auth_header("insights-pro@example.com")
    )
    assert response.status_code == 200
    assert len(response.json()) >= 1


async def test_forecast_unknown_connection_returns_404_for_pro_user(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "forecast-404@example.com", auth_header)
    owner.is_pro = True
    await db_session.commit()

    response = await client.get(
        "/socials/connections/999999/forecast/", headers=auth_header("forecast-404@example.com")
    )
    assert response.status_code == 404


async def test_forecast_forbidden_for_non_pro_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "forecast-free@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="forecast-1", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    response = await client.get(
        f"/socials/connections/{connection.id}/forecast/", headers=auth_header("forecast-free@example.com")
    )
    assert response.status_code == 403


async def test_forecast_forbidden_for_non_owner(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "forecast-owner2@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="forecast-2", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    intruder = await _get_or_create_user(client, db_session, "forecast-intruder@example.com", auth_header)
    intruder.is_pro = True
    await db_session.commit()

    response = await client.get(
        f"/socials/connections/{connection.id}/forecast/", headers=auth_header("forecast-intruder@example.com")
    )
    assert response.status_code == 403


async def test_forecast_defaults_to_naive_tier_with_no_promoted_model(
    client, db_session, auth_header, monkeypatch, tmp_path
):
    from app.ml import predict, registry

    monkeypatch.setattr(registry, "ARTIFACTS_DIR", tmp_path)
    monkeypatch.setattr(registry, "POINTER_PATH", tmp_path / "current.json")
    monkeypatch.setattr(predict, "_cache_loaded", False)
    monkeypatch.setattr(predict, "_cached_models", None)

    owner = await _get_or_create_user(client, db_session, "forecast-pro@example.com", auth_header)
    owner.is_pro = True
    await db_session.commit()

    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="forecast-3", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    for i, day in enumerate([20, 21, 22]):
        db_session.add(
            ConnectionStat(
                connection_id=connection.id,
                snapshot_date=date(2026, 8, day),
                stats={"subscribers": 100 + i * 5, "videos": 5, "views": 5000 + i * 100},
            )
        )
    await db_session.commit()

    response = await client.get(
        f"/socials/connections/{connection.id}/forecast/", headers=auth_header("forecast-pro@example.com")
    )
    assert response.status_code == 200
    payload = response.json()
    assert {item["metric"] for item in payload} == {"subscribers", "videos", "views"}
    for item in payload:
        assert all(point["tier"] == "naive" for point in item["points"])


async def test_stats_snapshot_is_deduped_within_the_same_day(client, db_session, auth_header):
    owner = await _get_or_create_user(client, db_session, "dedup-owner@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="dedup-1", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    fake_info = {
        "channel_id": "dedup-1", "title": "Dedup Channel", "thumbnail_url": None,
        "subscriber_count": 100, "video_count": 5, "view_count": 5000,
    }
    with patch("app.routers.socials.youtube_service.fetch_channel_info", new=AsyncMock(return_value=fake_info)):
        await client.get(f"/socials/connections/{connection.id}/stats/", headers=auth_header("dedup-owner@example.com"))
        await client.get(f"/socials/connections/{connection.id}/stats/", headers=auth_header("dedup-owner@example.com"))

    result = await db_session.execute(select(ConnectionStat).where(ConnectionStat.connection_id == connection.id))
    rows = result.scalars().all()
    assert len(rows) == 1


async def test_capture_snapshot_dedupes_same_day_but_allows_new_day(db_session, client, auth_header):
    """Directly exercises the service function with explicit dates (the injectable
    seam) rather than the endpoint's real wall-clock date, so this test is fully
    deterministic regardless of when it runs."""
    from app.services.snapshots import capture_snapshot_if_needed

    owner = await _get_or_create_user(client, db_session, "dedup-owner2@example.com", auth_header)
    connection = Connection(user_id=owner.id, platform=Platform.youtube, external_user_id="dedup-2", access_token="secret")
    db_session.add(connection)
    await db_session.commit()
    await db_session.refresh(connection)

    day_one = date(2026, 1, 1)
    day_two = date(2026, 1, 2)

    await capture_snapshot_if_needed(db_session, connection.id, {"subscribers": 100}, snapshot_date=day_one)
    await capture_snapshot_if_needed(db_session, connection.id, {"subscribers": 101}, snapshot_date=day_one)

    result = await db_session.execute(select(ConnectionStat).where(ConnectionStat.connection_id == connection.id))
    rows = result.scalars().all()
    assert len(rows) == 1
    assert rows[0].stats == {"subscribers": 100}  # the second same-day call was a no-op, first value stands

    await capture_snapshot_if_needed(db_session, connection.id, {"subscribers": 110}, snapshot_date=day_two)

    result = await db_session.execute(select(ConnectionStat).where(ConnectionStat.connection_id == connection.id))
    rows = result.scalars().all()
    assert len(rows) == 2
