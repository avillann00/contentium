from urllib.parse import urlencode

import httpx

from app.config import get_settings

settings = get_settings()


class YouTubeOAuthService:
    """Google OAuth client scoped to read-only YouTube channel data. Only
    requests youtube.readonly — we already know who the user is from their
    session, so there's no need to re-request openid/email/profile here."""

    AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
    TOKEN_URL = "https://oauth2.googleapis.com/token"
    CHANNELS_URL = "https://www.googleapis.com/youtube/v3/channels"
    REVOKE_URL = "https://oauth2.googleapis.com/revoke"
    SCOPE = "https://www.googleapis.com/auth/youtube.readonly"

    def build_authorize_url(self, state: str) -> str:
        params = {
            "client_id": settings.google_client_id,
            "redirect_uri": settings.youtube_redirect_uri,
            "response_type": "code",
            "scope": self.SCOPE,
            "access_type": "offline",
            "prompt": "consent",
            "state": state,
        }
        return f"{self.AUTHORIZE_URL}?{urlencode(params)}"

    async def exchange_code(self, code: str) -> dict:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                self.TOKEN_URL,
                data={
                    "client_id": settings.google_client_id,
                    "client_secret": settings.google_client_secret,
                    "code": code,
                    "grant_type": "authorization_code",
                    "redirect_uri": settings.youtube_redirect_uri,
                },
            )
            response.raise_for_status()
            return response.json()

    async def refresh_access_token(self, refresh_token: str) -> dict:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                self.TOKEN_URL,
                data={
                    "client_id": settings.google_client_id,
                    "client_secret": settings.google_client_secret,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                },
            )
            response.raise_for_status()
            return response.json()

    async def fetch_channel_info(self, access_token: str) -> dict:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                self.CHANNELS_URL,
                params={"part": "snippet,statistics", "mine": "true"},
                headers={"Authorization": f"Bearer {access_token}"},
            )
            response.raise_for_status()
            data = response.json()

        items = data.get("items", [])
        if not items:
            raise ValueError("No YouTube channel found for this account")

        channel = items[0]
        snippet = channel.get("snippet", {})
        statistics = channel.get("statistics", {})

        return {
            "channel_id": channel.get("id"),
            "title": snippet.get("title"),
            "thumbnail_url": snippet.get("thumbnails", {}).get("default", {}).get("url"),
            "subscriber_count": _as_int(statistics.get("subscriberCount")),
            "video_count": _as_int(statistics.get("videoCount")),
            "view_count": _as_int(statistics.get("viewCount")),
        }

    async def revoke(self, access_token: str) -> None:
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                await client.post(self.REVOKE_URL, params={"token": access_token})
        except httpx.HTTPError:
            # Best-effort: local disconnect must still succeed even if Google's revoke call fails.
            pass


def _as_int(value: str | None) -> int | None:
    if value is None:
        return None
    try:
        return int(value)
    except ValueError:
        return None
