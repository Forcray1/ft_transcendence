#!/bin/bash
# Adds the ft_transcendence domains to the server's Caddy configuration.
#
#   sudo bash caddy-setup.sh
#
# Backs up /etc/caddy/Caddyfile, puts deploy/Caddyfile between two marker
# lines (replacing the previous version if any), checks the result as the
# caddy user, then reloads Caddy. If anything fails, the backup is restored,
# so the other sites keep working. Run it again after changing deploy/Caddyfile.
set -euo pipefail

CADDYFILE=/etc/caddy/Caddyfile
CADDY_USER=caddy
SRC="$(cd "$(dirname "$0")" && pwd)/Caddyfile"
MARKER="# --- ft_transcendence (deploy/Caddyfile) ---"
END_MARKER="# --- end ft_transcendence ---"

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo: sudo bash $0"; exit 1; }
[ -f "$SRC" ] || { echo "Caddyfile must be next to this script"; exit 1; }

backup="$CADDYFILE.avant-transcendance-$(date +%Y%m%d%H%M%S)"
cp "$CADDYFILE" "$backup"

restore() {
    cp "$backup" "$CADDYFILE"
    echo "Failed: $CADDYFILE restored from $backup (Caddy keeps its previous configuration)."
    exit 1
}

# Remove the previous block: from MARKER to END_MARKER, or to the end of the
# file for the first version, which had no end marker.
if grep -qF "$MARKER" "$CADDYFILE"; then
    awk -v start="$MARKER" -v end="$END_MARKER" '
        $0 == start { skip = 1; next }
        skip && $0 == end { skip = 0; next }
        !skip { print }
    ' "$backup" | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}' > "$CADDYFILE"
    echo "Replacing the ft_transcendence block in $CADDYFILE."
fi
{ printf '\n%s\n' "$MARKER"; cat "$SRC"; printf '%s\n' "$END_MARKER"; } >> "$CADDYFILE"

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
