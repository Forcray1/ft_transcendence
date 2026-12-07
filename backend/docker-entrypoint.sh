#!/bin/sh
# Container start: bring the database schema up to date, then serve the API.
set -eu

alembic upgrade head

# --proxy-headers: trust X-Forwarded-* from nginx (client IP, https scheme).
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 \
    --proxy-headers --forwarded-allow-ips "*"
