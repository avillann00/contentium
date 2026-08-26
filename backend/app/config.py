from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    debug: bool = False
    allowed_hosts: str = "localhost,127.0.0.1"

    database_url: str
    database_ssl_require: bool = True
    nextauth_secret: str

    stripe_secret_key: str
    stripe_secret_webhook: str
    stripe_price_id: str
    stripe_success_url: str
    stripe_cancel_url: str

    cors_allowed_origins: str = "http://localhost:3000"
    frontend_url: str = "http://localhost:3000"

    tiktok_client_key: str = ""
    tiktok_client_secret: str = ""
    tiktok_redirect_uri: str = ""

    # Same Google OAuth client NextAuth uses for login (frontend/.env.local),
    # reused here for the YouTube-connect flow with an additional scope.
    google_client_id: str = ""
    google_client_secret: str = ""
    youtube_redirect_uri: str = ""

    @property
    def allowed_hosts_list(self) -> list[str]:
        return [h.strip() for h in self.allowed_hosts.split(",") if h.strip()]

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]

    @property
    def async_database_url(self) -> str:
        url = self.database_url
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql://") and "+asyncpg" not in url:
            return url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()
