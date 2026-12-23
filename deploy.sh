#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

usage() {
  echo "Usage: ./deploy.sh local | ./deploy.sh main [letsencrypt-email]"
}

fail() {
  echo "Error: $*" >&2
  exit 1
}

case "${1:-}" in
  local)
    [[ $# == 1 ]] || { usage >&2; exit 2; }
    command -v npm >/dev/null || fail "Install Node.js 24 LTS and npm first."
    cd chapter-1
    npm ci --include=dev --no-audit --no-fund
    exec env NODE_ENV=development npm run dev
    ;;
  main)
    [[ $# -le 2 ]] || { usage >&2; exit 2; }
    ;;
  -h|--help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac

# Run on the Lightsail host as the checkout owner. Only system changes need sudo.
[[ $EUID != 0 ]] || fail "Run as the ubuntu user, without sudo. The script calls sudo when needed."
[[ -r /etc/os-release && -d /run/systemd/system ]] || fail "Production requires Ubuntu with systemd."
. /etc/os-release
[[ $ID == ubuntu ]] || fail "Use a plain Ubuntu Lightsail instance (recommended: 24.04 LTS)."
for file in chapter-{1,2,3}/shared/protocol.ts chapter-{1,2,3}/index.html shared/world.ts chapter-1/package-lock.json; do
  [[ -f $file ]] || fail "Incomplete checkout: missing $file. Copy the full project to the server."
done

domain=kayleedrew.com
base=/opt/kayleedrew
webroot=/var/www/kayleedrew-acme
email=${2:-${LETSENCRYPT_EMAIL:-}}
sudo -v
if ! sudo test -s "/etc/letsencrypt/live/$domain/fullchain.pem"; then
  if [[ -z $email && -t 0 ]]; then
    read -rp "Let's Encrypt contact email: " email
  fi
  [[ $email == ?*@?*.?* ]] || fail "Supply a contact email: ./deploy.sh main you@example.com"
fi

echo "Installing production prerequisites..."
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
apt() { sudo env DEBIAN_FRONTEND=noninteractive apt-get "$@"; }
apt update
apt install -y ca-certificates curl nginx certbot rsync
if [[ $(node --version 2>/dev/null || true) != v24.* ]]; then
  sudo install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key |
    sudo tee /etc/apt/keyrings/kayleedrew-nodesource.asc >/dev/null
  sudo chmod 0644 /etc/apt/keyrings/kayleedrew-nodesource.asc
  echo 'deb [signed-by=/etc/apt/keyrings/kayleedrew-nodesource.asc] https://deb.nodesource.com/node_24.x nodistro main' |
    sudo tee /etc/apt/sources.list.d/kayleedrew-node.list >/dev/null
  apt update
fi
apt install -y nodejs
[[ $(node --version) == v24.* ]] || fail "Expected Node.js 24 from NodeSource."

echo "Building all chapters..."
(
  cd chapter-1
  npm ci --include=dev --no-audit --no-fund
  npm run build
  npm prune --omit=dev --no-audit --no-fund
)

# Bootstrap HTTP first. On subsequent deployments the TLS site stays enabled.
enable_site() {
  local site="kayleedrew-$1.conf"
  sudo install -m 0644 "deploy/$1.conf" "/etc/nginx/sites-available/$site"
  sudo ln -sfn "/etc/nginx/sites-available/$site" "/etc/nginx/sites-enabled/$site"
  sudo nginx -t
  sudo systemctl reload nginx
}
sudo install -d -m 0755 "$webroot"
sudo systemctl enable --now nginx
enable_site http
if ! sudo test -s "/etc/letsencrypt/live/$domain/fullchain.pem"; then
  echo "Requesting HTTPS for $domain. DNS must point here and TCP port 80 must be public."
  sudo certbot certonly --webroot -w "$webroot" --non-interactive --agree-tos \
    --email "$email" --cert-name "$domain" -d "$domain"
fi
sudo install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
sudo install -m 0755 deploy/reload-nginx.sh /etc/letsencrypt/renewal-hooks/deploy/kayleedrew
sudo systemctl enable --now certbot.timer
enable_site https

# Stage a complete, read-only release outside the user's home. The running
# service never sees npm replacing its dependencies during a rebuild.
sudo install -d -m 0755 "$base/releases"
release=$(sudo mktemp -d "$base/releases/game.XXXXXXXX")
sudo rsync -aR --safe-links --chown=root:root --chmod=Du=rwx,Dgo=rx,Fa+rX,Fgo-w \
  chapter-1/{dist,node_modules,server} chapter-{1,2,3}/{package.json,shared} "$release/"
sudo chmod 0755 "$release"
sudo install -m 0644 deploy/kayleedrew.service /etc/systemd/system/kayleedrew.service
sudo systemctl daemon-reload
sudo systemctl enable kayleedrew

activate() {
  sudo ln -sfn "$1" "$base/next" || return 1
  sudo mv -Tf "$base/next" "$base/current" || return 1
  sudo systemctl restart kayleedrew
}
previous=$(readlink "$base/current" || true)
if ! activate "$release" || ! curl --fail --silent --show-error --max-time 5 --noproxy '*' \
    --retry 8 --retry-delay 1 --retry-all-errors --resolve "$domain:443:127.0.0.1" \
    "https://$domain/health" | grep -qx ok; then
  if [[ -n $previous ]]; then
    echo "Health check failed; restoring the previous release." >&2
    activate "$previous"
  fi
  fail "Deployment failed. Check sudo journalctl -u kayleedrew -n 60 and sudo nginx -t."
fi

# Keep one known-good fallback without filling a small Lightsail disk.
for old in "$base"/releases/game.????????; do
  if [[ -d $old && $old != "$release" && $old != "$previous" ]]; then
    sudo rm -r -- "$old"
  fi
done
echo "Kaylee Drew is running at https://$domain/"
