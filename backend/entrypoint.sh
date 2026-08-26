#!/bin/sh
set -e

# Fine at a single-task desired count; would race if multiple tasks started
# concurrently against a fresh DB. Revisit as a separate one-off ECS task if
# this is ever scaled beyond 1.
alembic upgrade head
exec gunicorn app.main:app -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000 --workers 2
