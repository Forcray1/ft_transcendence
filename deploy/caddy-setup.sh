#!/bin/bash
# Adds the ft_transcendence domains to the server's Caddy configuration.
#
#   sudo bash caddy-setup.sh
#
# Backs up /etc/caddy/Caddyfile, appends deploy/Caddyfile once, checks the
# result as the caddy user, then reloads Caddy. If anything fails, the backup
# is restored, so the other sites keep working. Running it again is safe.
set -euo pipefail

CADDYFILE=/etc/caddy/Caddyfile
CADDY_USER=caddy
SRC="$(cd "$(dirname "$0")" && pwd)/Caddyfile"
MARKER="# --- ft_transcendence (deploy/Caddyfile) ---"

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo: sudo bash $0"; exit 1; }
[ -f "$SRC" ] || { echo "Caddyfile must be next to this script"; exit 1; }

backup="$CADDYFILE.avant-transcendance-$(date +%Y%m%d%H%M%S)"
cp "$CADDYFILE" "$backup"

restore() {
    cp "$backup" "$CADDYFILE"
    echo "Failed: $CADDYFILE restored from $backup (Caddy keeps its previous configuration)."
    exit 1
}

if grep -qF "$MARKER" "$CADDYFILE"; then
    echo "The ft_transcendence block is already in $CADDYFILE."
else
    { printf '\n%s\n' "$MARKER"; cat "$SRC"; } >> "$CADDYFILE"
fi

# The log files must belong to the caddy user (a check run as root would
# create them as root, and Caddy could not open them).
for log in $(grep -oE '/var/log/caddy/[a-z.]*transcendance[a-z.]*\.log' "$CADDYFILE" | sort -u); do
    touch "$log"
    chown "$CADDY_USER:$CADDY_USER" "$log"
done

# Checked as the caddy user, with the same rights as the service.
runuser -u "$CADDY_USER" -- caddy validate --adapter caddyfile --config "$CADDYFILE" \
    > /dev/null 2>&1 || { runuser -u "$CADDY_USER" -- caddy validate --adapter caddyfile --config "$CADDYFILE" || true; restore; }

systemctl reload caddy || restore
echo "Caddy reloaded with the ft_transcendence domains (backup: $backup)."
