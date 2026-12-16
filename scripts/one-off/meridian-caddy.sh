#!/usr/bin/env bash
# Serves Meridian at https://meridian.jamescq.com and redirects the old
# jamescq.com/maze and jamescq.com/meridian paths there.
# Run on the server with: sudo bash meridian-caddy.sh
#
# Needs a DNS record for meridian.jamescq.com pointing at this server FIRST,
# because Caddy has to prove it owns the name to get a certificate.
#
# Changes: renames /var/www/maze to /var/www/meridian, edits
# /etc/caddy/Caddyfile (a dated backup is kept), reloads Caddy.
# Nothing is deleted. Caddy is reloaded, not restarted, so there is no downtime.
set -euo pipefail

CADDYFILE=/etc/caddy/Caddyfile
BACKUP="$CADDYFILE.bak-meridian-$(date +%Y%m%d_%H%M%S)"

[ -d /var/www/maze ] || { echo "FATAL: /var/www/maze not found" >&2; exit 1; }
[ ! -e /var/www/meridian ] || { echo "FATAL: /var/www/meridian already exists" >&2; exit 1; }

NEW_IP=$(getent ahostsv4 meridian.jamescq.com | awk 'NR==1{print $1}') \
  || { echo "FATAL: meridian.jamescq.com does not resolve yet. Add the DNS record first." >&2; exit 1; }
SITE_IP=$(getent ahostsv4 jamescq.com | awk 'NR==1{print $1}')
echo "meridian.jamescq.com -> $NEW_IP   (jamescq.com -> $SITE_IP)"
[ "$NEW_IP" = "$SITE_IP" ] || echo "WARNING: the two names resolve differently. Fine behind a proxy, wrong otherwise."

cp -p "$CADDYFILE" "$BACKUP"

python3 - "$CADDYFILE" <<'PY'
import re, sys
path = sys.argv[1]
text = open(path).read()

# The old /maze block: its comment lines, `handle_path /maze/*` and `handle /maze`.
old = re.compile(
    r"(?:[ \t]*#[^\n]*\n)*"
    r"[ \t]*handle_path /maze/\* \{[^}]*\}\n"
    r"[ \t]*handle /maze \{[^}]*\}\n"
)
new = """	# Meridian lives at meridian.jamescq.com. Old paths redirect there.
	@old_meridian path /maze /maze/* /meridian /meridian/*
	redir @old_meridian https://meridian.jamescq.com/ permanent
"""
text, count = old.subn(new, text)
assert count == 1, "expected exactly one /maze block in the Caddyfile"

text = text.rstrip("\n") + """

meridian.jamescq.com {
	root * /var/www/meridian
	file_server
}
"""
open(path, "w").write(text)
PY

mv /var/www/maze /var/www/meridian

if ! caddy validate --config "$CADDYFILE" --adapter caddyfile; then
  echo "FATAL: new Caddyfile is invalid. Restoring the previous state." >&2
  cp -p "$BACKUP" "$CADDYFILE"
  mv /var/www/meridian /var/www/maze
  exit 1
fi

systemctl reload caddy
echo "Waiting for the certificate..."
ok=""
for _ in $(seq 1 20); do
  if curl -sfI https://meridian.jamescq.com/ >/dev/null 2>&1; then ok=1; break; fi
  sleep 3
done
[ -n "$ok" ] || { echo "FATAL: https://meridian.jamescq.com/ is not answering after 60s. Check: journalctl -u caddy -n 50" >&2; exit 1; }
curl -sI https://meridian.jamescq.com/ | head -1
curl -sI https://jamescq.com/maze/ | grep -i -E '^(HTTP|location)'
echo "Done. Caddyfile backup: $BACKUP"
