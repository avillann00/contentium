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
