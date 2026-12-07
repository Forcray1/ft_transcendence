#!/bin/sh
# Run by the nginx image entrypoint before nginx starts.
# Creates a self-signed certificate the first time; it is kept in a volume.
set -eu

CERT_DIR=/etc/nginx/certs
CERT="$CERT_DIR/cert.pem"
KEY="$CERT_DIR/key.pem"

if [ -s "$CERT" ] && [ -s "$KEY" ]; then
    echo "self-signed-cert: using existing certificate"
    exit 0
fi

# CERT_HOSTS: comma-separated names and IPs the certificate is valid for,
# e.g. "localhost,127.0.0.1,c1r2p3.42.fr" to play from another machine.
san=""
for h in $(echo "${CERT_HOSTS:-localhost,127.0.0.1}" | tr ',' ' '); do
    case "$h" in
        *[!0-9.]*) san="$san,DNS:$h" ;;
        *)         san="$san,IP:$h" ;;
    esac
done
san="${san#,}"

mkdir -p "$CERT_DIR"
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout "$KEY" -out "$CERT" \
    -subj "/CN=ft_transcendence" \
    -addext "subjectAltName=$san" 2>/dev/null
chmod 600 "$KEY"
echo "self-signed-cert: created certificate for $san"
