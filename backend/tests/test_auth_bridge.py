import jwt
from sqlalchemy import select

from app.config import get_settings
from app.models.user import User

settings = get_settings()


async def test_creates_user_on_first_authenticated_request(client, db_session, auth_header):
    headers = auth_header("newuser@example.com", "New User")

    response = await client.get("/socials/connections/", headers=headers)

    assert response.status_code == 200
    assert response.json() == []

    result = await db_session.execute(select(User).where(User.email == "newuser@example.com"))
    user = result.scalar_one()
    assert user.username == "newuser"
    assert user.first_name == "New"
    assert user.last_name == "User"
    assert user.hashed_password is None


async def test_get_or_create_is_idempotent(client, db_session, auth_header):
    headers = auth_header("repeat@example.com")

    await client.get("/socials/connections/", headers=headers)
    await client.get("/socials/connections/", headers=headers)

    result = await db_session.execute(select(User).where(User.email == "repeat@example.com"))
    assert len(result.scalars().all()) == 1


async def test_missing_auth_header_is_rejected(client):
    response = await client.get("/socials/connections/")
    assert response.status_code == 401


async def test_invalid_token_is_rejected(client):
    response = await client.get("/socials/connections/", headers={"Authorization": "Bearer not-a-jwt"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid token"


async def test_expired_token_is_rejected(client):
    token = jwt.encode({"email": "expired@example.com", "exp": 1}, settings.nextauth_secret, algorithm="HS256")
    response = await client.get("/socials/connections/", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Token expired"


async def test_token_without_email_is_rejected(client):
    token = jwt.encode({"name": "No Email"}, settings.nextauth_secret, algorithm="HS256")
    response = await client.get("/socials/connections/", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Email not provided in token"
