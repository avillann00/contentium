# Contentium

This is the official repository for the app [Contentium](https://contentium.vercel.app/)

This app aims to offer personalized management and suggestions for content creators: connect your social media accounts (YouTube, TikTok, X, etc.), see all your data in one place, and get analytics and ML-driven suggestions on how your accounts are trending.

### Frontend

Features:
- A dashboard that lets users view their connected social accounts in one place, including historical trend charts and forecasted trend points.
- NextAuth handles login (Google OAuth + username/password), issuing a signed JWT that the backend trusts as identity.
- Stripe-powered Pro subscriptions, gating performance insights and trend forecasts behind `is_pro` while keeping graphs free for everyone.

For the frontend I am using [Next.js](https://nextjs.org/) (App Router, TypeScript, Tailwind CSS) and [Recharts](https://recharts.org/) for the trend charts.

Tests: [Vitest](https://vitest.dev/) + [React Testing Library](https://testing-library.com/react) live in `frontend/tests/`. Run with `npm test`.

I am also using [Vercel](https://vercel.com/) to host the frontend.

### Backend

Features:
- Handles all data to and from the frontend: user accounts, social connections, payments, and stat history.
- Trusts the JWT NextAuth signs client-side (`NEXTAUTH_SECRET`) as the source of identity — the backend never issues its own session tokens.
- Social account connections: OAuth flow for linking a platform account (initiate → callback → token storage), currently live for **YouTube** (with live channel stats). TikTok's connect flow exists in the code but is disabled in the UI for now; X is not built yet, though the pattern (see `app/services/`) is meant to be reused for both.
- Stripe subscriptions: checkout, webhook-driven `is_pro` grant/revoke on subscribe/cancel/payment-failure.
- Historical stat snapshots captured opportunistically (at most once per connection per day) whenever live stats are fetched, powering both the trend charts and the insights/forecasting below.

For the backend I am using [FastAPI](https://fastapi.tiangolo.com/) with [SQLAlchemy](https://www.sqlalchemy.org/) (async) and [Alembic](https://alembic.sqlalchemy.org/) for migrations. (Originally built on Django REST Framework — the old implementation is kept for reference in `backend_django_old/`.)

Tests: [pytest](https://docs.pytest.org/) + pytest-asyncio live in `backend/tests/`, running against a real Postgres test database. Run with `pytest` (from `backend/`, with the venv active).

I am also using [Heroku](https://www.heroku.com/) to host the backend.

### Machine learning

Pro accounts get two kinds of ML-driven output, both built around the same real constraint: there's not much historical data yet, so nothing here overclaims accuracy it doesn't have.

- **Rule-based insights** (`app/services/insights.py`) — deterministic, no external API calls, plain-language observations about subscriber/view trends. Explicitly designed as a swap point for a real LLM-backed generator later, with the same function signature.
- **Trend forecasting** (`app/ml/`) — one XGBoost regressor per metric (subscribers/videos/views), trained on windowed features from real snapshot history and evaluated on temporal + entity holdouts against a persistence baseline and the rule-based insights' own signal. A model is only promoted if it actually beats both, on both holdouts. Until then (and for any connection whose channel doesn't yet have a promoted model), forecasts fall back to a simple linear extrapolation of that channel's own recent history, so the trend chart always has *something* to show — always visibly marked as a forecast, never presented as confirmed data. Retrain via `python -m app.ml.train` (from `backend/`); it's a safe no-op until there's enough pooled data across enough connections.

### Database

Features:
- Stores users, social connections (with OAuth tokens), historical stat snapshots, and fetched posts/insights for later analytics use.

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

Docker Compose (backend + frontend + Postgres together, one command):
```
docker compose up --build
```
Reads `backend/.env` and `frontend/.env.local` for secrets - both still need to exist locally first, same as the non-Docker setup above.

### CI/CD

GitHub Actions (`.github/workflows/ci.yml`) runs on every push/PR: `backend-test` (pytest against a real Postgres service container) and `frontend-test` (typecheck, production build, vitest) run independently of any Docker build, since a passing image build isn't a substitute for an actual test suite. `security-scan` runs gitleaks, `npm audit --audit-level=critical`, and `pip-audit` alongside them. A `build-and-push` job (builds both Docker images and pushes to ECR via GitHub's OIDC federation, no static AWS keys) only runs once all three pass.

### Infrastructure

Terraform (`terraform/`) provisions an AWS deployment - ECS Fargate running both containers, RDS Postgres with credentials in Secrets Manager, one ALB with path-based routing so the frontend can call the API same-origin, layered security groups, and the IAM roles (including the GitHub OIDC role the CI pipeline assumes). This is written and validated (`terraform validate`, a full `terraform plan`) but not currently applied - the app runs on Vercel/Heroku/Supabase as described above; this is a from-scratch cloud deployment path kept ready to use, not the live one.
