# Backend image: FastAPI served by uvicorn.
# Build context: repository root (see docker-compose.yml).
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    MEDIA_DIR=/data/media

WORKDIR /app

# Dependencies first, so code changes do not reinstall them.
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY backend/ .

# Run as an unprivileged user. The media folder belongs to it, so the
# named volume mounted there inherits this ownership on first use.
# The code stays owned by root but readable by everyone, whatever the file
# modes were on the machine that built the image (umask, fresh clone).
RUN useradd --create-home --uid 1000 app \
    && mkdir -p "$MEDIA_DIR" \
    && chown -R app:app "$MEDIA_DIR" \
    && chmod -R a+rX,go-w /app
USER app

EXPOSE 8000

# Applies the database migrations, then starts uvicorn.
ENTRYPOINT ["./docker-entrypoint.sh"]
