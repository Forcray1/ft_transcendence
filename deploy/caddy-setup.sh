#!/bin/bash
# Adds the ft_transcendence domains to the server's Caddy configuration.
#
#   sudo bash caddy-setup.sh
#
# Backs up /etc/caddy/Caddyfile, appends deploy/Caddyfile once, checks the
# result with `caddy validate`, then reloads Caddy (or restores the backup).
set -euo pipefail

CADDYFILE=/etc/caddy/Caddyfile
SRC="$(cd "$(dirname "$0")" && pwd)/Caddyfile"
MARKER="# --- ft_transcendence (deploy/Caddyfile) ---"

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo: sudo bash $0"; exit 1; }
[ -f "$SRC" ] || { echo "Caddyfile must be next to this script"; exit 1; }

if grep -qF "$MARKER" "$CADDYFILE"; then
    echo "Already configured in $CADDYFILE (remove the block after the marker to replace it)."
    exit 0
fi

backup="$CADDYFILE.avant-transcendance-$(date +%Y%m%d%H%M)"
cp "$CADDYFILE" "$backup"
{ printf '\n%s\n' "$MARKER"; cat "$SRC"; } >> "$CADDYFILE"

if caddy validate --adapter caddyfile --config "$CADDYFILE" > /dev/null 2>&1; then
    systemctl reload caddy
    echo "Caddy reloaded with the ft_transcendence domains (backup: $backup)."
else
    caddy validate --adapter caddyfile --config "$CADDYFILE" || true
    cp "$backup" "$CADDYFILE"
    echo "Invalid configuration: $CADDYFILE restored from $backup."
    exit 1
fi
