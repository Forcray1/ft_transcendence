# Reverse proxy image: serves the built frontend over HTTPS and forwards
# /api and /ws to the backend.
# Build context: repository root (see docker-compose.yml).

# Stage 1: build the React frontend.
FROM node:20-alpine AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
# The API is on the same origin behind nginx: the frontend uses relative URLs.
ENV VITE_API_URL=""
RUN npm run build

# Stage 2: nginx with the static files.
FROM nginx:1.27-alpine
RUN apk add --no-cache openssl
COPY nginx/templates/ /etc/nginx/templates/
COPY nginx/snippets/ /etc/nginx/snippets/
COPY --chmod=755 nginx/15-self-signed-cert.sh /docker-entrypoint.d/
COPY --from=frontend /frontend/dist /usr/share/nginx/html
