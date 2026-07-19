# Contentium

This is the official repository for the app [Contentium](https://contentium.vercel.app/)

This app aims to offer personalized management and suggestions for content creators: connect your social media accounts (YouTube, TikTok, X, etc.), see all your data in one place, and eventually get analytics and AI/ML-driven suggestions on what and when to post.

### Frontend

Features:
- A dashboard that lets users view their connected social accounts in one place.
- NextAuth handles login (Google OAuth + username/password), issuing a signed JWT that the backend trusts as identity.

For the frontend I am using [Next.js](https://nextjs.org/) (App Router, TypeScript, Tailwind CSS).

Tests: [Vitest](https://vitest.dev/) + [React Testing Library](https://testing-library.com/react) live in `frontend/tests/`. Run with `npm test`.

I am also using [Vercel](https://vercel.com/) to host the frontend.

### Backend

Features:
- Handles all data to and from the frontend: user accounts, social connections, and payments.
- Trusts the JWT NextAuth signs client-side (`NEXTAUTH_SECRET`) as the source of identity — the backend never issues its own session tokens.
- Social account connections: OAuth flow for linking a platform account (initiate → callback → token storage), currently implemented for **TikTok**. YouTube and X are not yet built, though the pattern (see `app/services/`) is meant to be reused for them.

For the backend I am using [FastAPI](https://fastapi.tiangolo.com/) with [SQLAlchemy](https://www.sqlalchemy.org/) (async) and [Alembic](https://alembic.sqlalchemy.org/) for migrations. (Originally built on Django REST Framework — the old implementation is kept for reference in `backend_django_old/`.)

Tests: [pytest](https://docs.pytest.org/) + pytest-asyncio live in `backend/tests/`, running against a real Postgres test database. Run with `pytest` (from `backend/`, with the venv active).

I am also using [Heroku](https://www.heroku.com/) to host the backend.

### Database

Features:
- Stores users, social connections (with OAuth tokens), and fetched posts/insights for later analytics use.

For the database I am using [PostgreSQL](https://www.postgresql.org/).

I am also using [Supabase](https://supabase.com/) to host the database.

### Local development

Backend:
```
cd backend
python3.12 -m venv venv && source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env   # fill in real values; set DATABASE_SSL_REQUIRE=False for local Postgres
alembic upgrade head
uvicorn app.main:app --reload
```

Frontend:
```
cd frontend
npm install
npm run dev
```
