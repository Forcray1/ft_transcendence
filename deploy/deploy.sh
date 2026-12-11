#!/bin/bash
# Deployment of ft_transcendence on the server, run as the `transcendence` user.
#
# Installed by server-setup.sh as /usr/local/bin/ft-transcendence-deploy
# (owned by root, so the deploy user cannot change it). It is the forced
# command of the GitHub Actions SSH key: whatever the client asks, SSH runs
# only this script.
#
# Input: a git bundle of the `production` branch on stdin (the workflow
# sends it). The server never needs access to GitHub.
# It updates the clone in ~/Documents/ft_transcendence, creates .env the
# first time, and rebuilds and restarts the stack with rootless Docker.
set -euo pipefail
# Normal file modes for the code; privacy comes from the home folder (700)
# and from .env (600).
umask 022

APP_DIR="$HOME/Documents/ft_transcendence"
BRANCH=production
REPO_URL="https://github.com/Forcray1/ft_transcendence.git"
MAX_BUNDLE_SIZE=$((300 * 1024 * 1024))

export PATH=/usr/local/bin:/usr/bin:/bin
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
export DOCKER_HOST="unix://$XDG_RUNTIME_DIR/docker.sock"

log() { printf '[deploy] %s\n' "$*"; }

# One deployment at a time.
exec 9>"$HOME/.deploy.lock"
flock -w 900 9 || { log "another deployment is still running"; exit 1; }

bundle="$(mktemp "$HOME/.deploy-XXXXXX.bundle")"
trap 'rm -f "$bundle"' EXIT

head -c "$MAX_BUNDLE_SIZE" > "$bundle"
if [ ! -s "$bundle" ]; then
    log "nothing received on stdin: expected a git bundle of '$BRANCH'"
    exit 1
fi

# 1. Code: clone the first time, then update from the bundle.
if [ ! -d "$APP_DIR/.git" ]; then
    log "first deployment: cloning into $APP_DIR"
    git clone --quiet --branch "$BRANCH" "$bundle" "$APP_DIR"
    # Keep the real address for reference; the server never fetches from it.
    git -C "$APP_DIR" remote set-url origin "$REPO_URL"
else
    git -C "$APP_DIR" fetch --quiet --force "$bundle" \
        "refs/heads/$BRANCH:refs/remotes/deploy/$BRANCH"
    git -C "$APP_DIR" checkout --quiet --force -B "$BRANCH" "refs/remotes/deploy/$BRANCH"
    # Remove stray files, but keep ignored ones such as .env.
    git -C "$APP_DIR" clean --quiet -fd
fi
cd "$APP_DIR"
log "code: $(git log -1 --format='%h %s (%an, %cr)')"

# 2. Configuration: created once with fresh secrets, then never touched.
if [ ! -f .env ]; then
    log "creating .env with new secrets"
    secret_key="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
    db_password="$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')"
    ips="$(hostname -I | tr ' ' '\n' | grep -E '^[0-9]+(\.[0-9]+){3}$' | grep -v '^172\.' | paste -sd, -)"
    cert_hosts="localhost,127.0.0.1,$(hostname)${ips:+,$ips}"
    sed -e "s/^SECRET_KEY=.*/SECRET_KEY=$secret_key/" \
        -e "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$db_password/" \
        -e "s/^CERT_HOSTS=.*/CERT_HOSTS=$cert_hosts/" \
        .env.example > .env
    chmod 600 .env
fi

# Settings of this server, added if missing (a value changed by hand is kept).
ensure_env() {
    grep -q "^$1=" .env || { printf '%s=%s\n' "$1" "$2" >> .env; log ".env: added $1=$2"; }
}
# Behind Caddy, which serves the public domains: not reachable directly.
ensure_env BIND_ADDRESS 127.0.0.1
# Only Caddy can reach nginx (127.0.0.1), so its X-Forwarded-For header is
# trusted for the real client IP (rate limits per client, not per proxy).
ensure_env TRUSTED_PROXIES 0.0.0.0/0
# Only pages of the public domain may open the WebSocket, whatever Host the
# proxy forwards.
ensure_env ALLOWED_ORIGINS https://transcendance.codeky.fr

# 3. Build and restart. Data stays in the Docker volumes.
log "building and starting the containers"
docker compose up -d --build --remove-orphans --wait --wait-timeout 300
docker image prune -f > /dev/null

docker compose ps --format 'table {{.Service}}\t{{.Status}}'
log "done: https://$(hostname):$(grep -E '^HTTPS_PORT=' .env | cut -d= -f2)"
