#!/bin/sh
# Container start: bring the database schema up to date, then serve the API.
set -eu

alembic upgrade head

# --proxy-headers: trust X-Forwarded-* from nginx (client IP, https scheme).
# --ws-max-size: refuse huge WebSocket frames before reading them (the
# protocol allows 4 KB per message, checked by the application).
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 \
    --proxy-headers --forwarded-allow-ips "*" \
    --ws-max-size 65536
