REGISTER_PAYLOAD = {
    "email": "alice@example.com",
    "username": "alice",
    "password": "correct-horse",
    "first_name": "Alice",
    "last_name": "Smith",
}


async def test_register_creates_user(client):
    response = await client.post("/users/register/", json=REGISTER_PAYLOAD)
    assert response.status_code == 201
    assert response.json() == {"message": "User successfully registered."}


async def test_register_duplicate_rejected(client):
    await client.post("/users/register/", json=REGISTER_PAYLOAD)
    response = await client.post("/users/register/", json=REGISTER_PAYLOAD)
    assert response.status_code == 400


async def test_login_success(client):
    await client.post("/users/register/", json=REGISTER_PAYLOAD)

    response = await client.post("/users/login/", json={"username": "alice", "password": "correct-horse"})

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["username"] == "alice"
    assert body["user"]["email"] == "alice@example.com"
    assert "access" not in body and "refresh" not in body


async def test_login_wrong_password_rejected(client):
    await client.post("/users/register/", json=REGISTER_PAYLOAD)

    response = await client.post("/users/login/", json={"username": "alice", "password": "wrong"})

    assert response.status_code == 400


async def test_login_unknown_user_rejected(client):
    response = await client.post("/users/login/", json={"username": "ghost", "password": "whatever"})
    assert response.status_code == 400


async def test_password_is_hashed_not_plaintext(client, db_session):
    from sqlalchemy import select

    from app.models.user import User

    await client.post("/users/register/", json=REGISTER_PAYLOAD)

    user = (await db_session.execute(select(User).where(User.username == "alice"))).scalar_one()
    assert user.hashed_password != "correct-horse"
    assert user.hashed_password.startswith("$2b$")


async def test_me_returns_current_user_with_created_at(client, auth_header):
    response = await client.get("/users/me/", headers=auth_header("me-check@example.com", "Me Check"))

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == "me-check@example.com"
    assert body["username"] == "me-check"
    assert "created_at" in body and body["created_at"]


async def test_me_requires_auth(client):
    response = await client.get("/users/me/")
    assert response.status_code == 401


async def test_me_works_for_google_style_login_with_no_local_password(client, db_session, auth_header):
    """The whole point of GET /users/me/ over threading data through the NextAuth
    JWT payload: it works identically whether the user signed in via Google
    (no local password ever set) or credentials."""
    from sqlalchemy import select

    from app.models.user import User

    await client.get("/socials/connections/", headers=auth_header("google-user@example.com", "Google User"))

    user = (await db_session.execute(select(User).where(User.email == "google-user@example.com"))).scalar_one()
    assert user.hashed_password is None

    response = await client.get("/users/me/", headers=auth_header("google-user@example.com"))
    assert response.status_code == 200
    assert response.json()["email"] == "google-user@example.com"
