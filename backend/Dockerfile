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
RUN useradd --create-home --uid 1000 app \
    && mkdir -p "$MEDIA_DIR" \
    && chown -R app:app "$MEDIA_DIR"
USER app

EXPOSE 8000

# --proxy-headers: trust X-Forwarded-* from nginx (client IP, https scheme).
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips", "*"]
