from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app.config import get_settings
from app.routers import payments, socials, users

settings = get_settings()

app = FastAPI(title="Contentium API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts_list or ["*"])

app.include_router(users.router)
app.include_router(socials.router)
app.include_router(payments.router)


@app.get("/")
async def root():
    return {"status": "ok"}
