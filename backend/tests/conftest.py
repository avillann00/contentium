import os

import jwt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import get_settings
from app.database import Base, get_db
from app.main import app

settings = get_settings()

# Run against a dedicated test database, never the dev/prod one.
TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    settings.async_database_url.rsplit("/", 1)[0] + "/contentium_test",
)

_connect_args = {"ssl": "require"} if settings.database_ssl_require else {}
# NullPool: pytest-asyncio gives each test its own event loop, and pooled asyncpg
# connections can't be reused across loops. A fresh connection per checkout avoids that.
test_engine = create_async_engine(TEST_DATABASE_URL, connect_args=_connect_args, poolclass=NullPool)
TestSessionLocal = async_sessionmaker(test_engine, expire_on_commit=False)


@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_database():
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await test_engine.dispose()


@pytest_asyncio.fixture(autouse=True)
async def clean_tables():
    """Truncate everything between tests so each test starts from a blank slate."""
    async with test_engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            await conn.execute(table.delete())


@pytest_asyncio.fixture
async def db_session():
    async with TestSessionLocal() as session:
        yield session


@pytest_asyncio.fixture
async def client(db_session):
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    # Host must match Settings.allowed_hosts_list or TrustedHostMiddleware rejects it (400).
    async with AsyncClient(transport=transport, base_url="http://localhost") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.fixture
def auth_header():
    def _make(email: str, name: str = "Test User") -> dict[str, str]:
        token = jwt.encode({"email": email, "name": name}, settings.nextauth_secret, algorithm="HS256")
        return {"Authorization": f"Bearer {token}"}

    return _make
