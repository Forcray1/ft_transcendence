#!/bin/bash
# One-time setup of the server for the automatic deployment of ft_transcendence.
#
#   sudo bash server-setup.sh [--new-key] [first-deployment.bundle]
#
#   --new-key  replace the GitHub Actions SSH key (the old one stops working)
#
# Read it before running it. It:
#   1. installs the packages rootless Docker needs (uidmap, slirp4netns);
#   2. creates the `transcendence` user: no password, no sudo, not in the
#      `docker` group, home readable by nobody else;
#   3. runs a rootless Docker daemon for this user only, so the deployment and
#      the containers have this user's rights and nothing more;
#   4. installs the deploy script, owned by root, as the only command this
#      user's SSH key can run (no shell, no forwarding, tailnet addresses only);
#   5. allows this user in the SSH configuration (AllowUsers);
#   6. optionally runs the first deployment from a git bundle;
#   7. creates the SSH key for GitHub Actions and prints what to add to the
#      repository secrets.
# Running it again is safe: finished steps are skipped.
set -euo pipefail

APP_USER=transcendence
DEPLOY_BIN=/usr/local/bin/ft-transcendence-deploy
SSHD_CONF=/etc/ssh/sshd_config.d/10-durcissement.conf
# Tailscale addresses (IPv4 and IPv6): the key only works from the tailnet.
KEY_FROM="100.64.0.0/10,fd7a:115c:a1e0::/48"
SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
REPLACE_KEY=0
if [ "${1:-}" = "--new-key" ]; then REPLACE_KEY=1; shift; fi
FIRST_BUNDLE="${1:-}"

step() { printf '\n==> %s\n' "$*"; }

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo: sudo bash $0"; exit 1; }
[ -f "$SRC_DIR/deploy.sh" ] || { echo "deploy.sh must be next to this script"; exit 1; }

step "1. Packages for rootless Docker"
apt-get update -qq
apt-get install -y -qq uidmap slirp4netns dbus-user-session > /dev/null

step "2. User $APP_USER"
if ! id "$APP_USER" > /dev/null 2>&1; then
    adduser --disabled-password --gecos "ft_transcendence deployment" "$APP_USER" > /dev/null
fi
passwd -l "$APP_USER" > /dev/null
chmod 700 "/home/$APP_USER"
if id -nG "$APP_USER" | tr ' ' '\n' | grep -qx -e sudo -e docker; then
    echo "Refusing: $APP_USER must not be in the sudo or docker group"; exit 1
fi
grep -q "^$APP_USER:" /etc/subuid && grep -q "^$APP_USER:" /etc/subgid || {
    echo "No subuid/subgid range for $APP_USER (needed by rootless Docker)"; exit 1; }
APP_UID="$(id -u "$APP_USER")"
install -d -o "$APP_USER" -g "$APP_USER" -m 700 "/home/$APP_USER/Documents"

step "3. Rootless Docker for $APP_USER"
loginctl enable-linger "$APP_USER"
for _ in $(seq 30); do [ -S "/run/user/$APP_UID/bus" ] && break; sleep 1; done
as_user() {
    (cd "/home/$APP_USER" && sudo -u "$APP_USER" -H env \
        XDG_RUNTIME_DIR="/run/user/$APP_UID" \
        DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$APP_UID/bus" \
        PATH=/usr/local/bin:/usr/bin:/bin "$@")
}
if [ ! -S "/run/user/$APP_UID/docker.sock" ]; then
    as_user dockerd-rootless-setuptool.sh install
fi
as_user systemctl --user enable --now docker > /dev/null 2>&1
as_user env DOCKER_HOST="unix:///run/user/$APP_UID/docker.sock" docker info --format \
    'rootless Docker OK: {{.ServerVersion}}, security: {{join .SecurityOptions ", "}}'

step "4. Deploy script and SSH restrictions"
install -o root -g root -m 755 "$SRC_DIR/deploy.sh" "$DEPLOY_BIN"
SSH_DIR="/home/$APP_USER/.ssh"
# Owned by root: the deploy user cannot add keys or change the restrictions.
install -d -o root -g root -m 755 "$SSH_DIR"
KEY_OWNER="${SUDO_USER:-root}"
KEY_OUT="$(getent passwd "$KEY_OWNER" | cut -d: -f6)/ft_transcendence_deploy_key"
NEW_KEY=0
if [ ! -s "$SSH_DIR/authorized_keys" ] || [ "$REPLACE_KEY" = 1 ]; then
    tmp="$(mktemp -d)"
    ssh-keygen -q -t ed25519 -N "" -C "github-actions ft_transcendence deploy" -f "$tmp/key"
    printf 'restrict,from="%s",command="%s" %s\n' "$KEY_FROM" "$DEPLOY_BIN" \
        "$(cat "$tmp/key.pub")" > "$SSH_DIR/authorized_keys"
    chmod 644 "$SSH_DIR/authorized_keys"
    # The private key only goes to the GitHub secret: hand it over, then delete it.
    install -o "$KEY_OWNER" -m 600 "$tmp/key" "$KEY_OUT"
    rm -rf "$tmp"
    NEW_KEY=1
fi
# Private keys left in /tmp by an interrupted earlier run of this script.
for pub in /tmp/tmp.*/key.pub; do
    [ -f "$pub" ] && grep -q "github-actions ft_transcendence deploy" "$pub" \
        && rm -rf "$(dirname "$pub")"
done

step "5. SSH access for $APP_USER"
if ! grep -Eq "^AllowUsers .*\b$APP_USER\b" "$SSHD_CONF"; then
    cp "$SSHD_CONF" "$SSHD_CONF.bak-ft-transcendence"
    sed -i -E "s/^(AllowUsers .*)$/\1 $APP_USER/" "$SSHD_CONF"
    if sshd -t; then
        systemctl reload ssh
        echo "AllowUsers updated (backup: $SSHD_CONF.bak-ft-transcendence)"
    else
        cp "$SSHD_CONF.bak-ft-transcendence" "$SSHD_CONF"
        echo "sshd configuration invalid, change reverted"; exit 1
    fi
fi

DEPLOY_STATUS="not run (no bundle given)"
if [ -n "$FIRST_BUNDLE" ]; then
    step "6. First deployment"
    if as_user "$DEPLOY_BIN" < "$FIRST_BUNDLE"; then
        DEPLOY_STATUS="OK"
    else
        DEPLOY_STATUS="FAILED (see the output above)"
    fi
fi

step "7. GitHub repository secrets (Settings > Secrets and variables > Actions)"
TS_IP="$(tailscale ip -4 2>/dev/null | head -1 || true)"
echo "DEPLOY_HOST        = ${TS_IP:-<the Tailscale IP of this server>}"
echo "DEPLOY_KNOWN_HOSTS = ${TS_IP:-<ip>} $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
if [ "$NEW_KEY" = 1 ] || [ -f "$KEY_OUT" ]; then
    echo "DEPLOY_SSH_KEY     = the whole content of $KEY_OUT"
    echo "                     (delete this file once the secret is added)"
else
    echo "DEPLOY_SSH_KEY     = unchanged (to replace it: run again with --new-key)"
fi
echo "TS_OAUTH_CLIENT_ID, TS_OAUTH_SECRET = a Tailscale OAuth client (see the README)"
echo
echo "First deployment: $DEPLOY_STATUS"
[ "$DEPLOY_STATUS" != "FAILED (see the output above)" ]
