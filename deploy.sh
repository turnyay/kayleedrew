#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

usage() {
  cat <<'EOF'
Usage:
  ./deploy.sh local
  ./deploy.sh main [letsencrypt-email]
  LIGHTSAIL_HOST=your.static.ip ./deploy.sh main [letsencrypt-email]

Lightsail Ubuntu has no login password. SSH uses a key, and the ubuntu user
can sudo without a password. From this computer, set LIGHTSAIL_HOST to the
instance IP. On the instance, log in as ubuntu and run ./deploy.sh main.
EOF
}

fail() {
  echo "Error: $*" >&2
  exit 1
}

as_root() {
  if [[ $EUID -eq 0 ]]; then
    "$@"
  else
    sudo -n "$@"
  fi
}

find_lightsail_key() {
  local candidate
  if [[ -n ${LIGHTSAIL_KEY:-} ]]; then
    [[ -f $LIGHTSAIL_KEY ]] || fail "LIGHTSAIL_KEY does not exist: $LIGHTSAIL_KEY"
    printf '%s\n' "$LIGHTSAIL_KEY"
    return
  fi
  for candidate in \
    "$HOME"/Downloads/LightsailDefaultKey*.pem \
    "$HOME"/.ssh/LightsailDefaultKey*.pem \
    "$HOME"/Downloads/LightsailDefaultKey* \
    "$HOME"/.ssh/LightsailDefaultKey*; do
    [[ -f $candidate ]] || continue
    printf '%s\n' "$candidate"
    return
  done
  return 1
}

remote_main() {
  local email=${1:-${LETSENCRYPT_EMAIL:-}}
  local host=${LIGHTSAIL_HOST#*@}
  local user=${LIGHTSAIL_USER:-ubuntu}
  local key ssh_opts remote
  command -v ssh >/dev/null || fail "Install OpenSSH client first."
  command -v rsync >/dev/null || fail "Install rsync first."
  key=$(find_lightsail_key) || fail "No Lightsail SSH key found. Download the default key from Lightsail → Account → SSH keys, then rerun with LIGHTSAIL_KEY=/path/to/key.pem LIGHTSAIL_HOST=$host ./deploy.sh main ${email:-you@example.com}"
  chmod 400 "$key" || true
  ssh_opts=(-i "$key" -o BatchMode=yes -o PasswordAuthentication=no -o StrictHostKeyChecking=accept-new)
  echo "Copying the project to $user@$host with the Lightsail SSH key..."
  rsync -az --delete \
    --exclude node_modules --exclude dist --exclude .git --exclude .vite \
    -e "ssh -i $(printf '%q' "$key") -o BatchMode=yes -o PasswordAuthentication=no -o StrictHostKeyChecking=accept-new" \
    ./ "$user@$host:~/kayleedrew/"
  remote="./deploy.sh main"
  [[ -n $email ]] && remote+=" $(printf '%q' "$email")"
  ssh "${ssh_opts[@]}" "$user@$host" "cd ~/kayleedrew && $remote"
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

if [[ -n ${LIGHTSAIL_HOST:-} ]]; then
  remote_main "${2:-}"
  exit
fi

# Lightsail Ubuntu logs in as ubuntu. A laptop account such as mike is not the server.
if [[ $(id -un) != ubuntu && $EUID -ne 0 ]]; then
  fail "This is not the Lightsail ubuntu user, so main deploy will not ask for a password here.
On the instance: Lightsail console → Connect using SSH, then ./deploy.sh main you@example.com
From this computer: LIGHTSAIL_HOST=your.static.ip ./deploy.sh main you@example.com"
fi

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
if [[ $EUID -ne 0 ]] && ! sudo -n true 2>/dev/null; then
  fail "sudo asked for a password. Lightsail Ubuntu does not use one.
Open the instance in the Lightsail console and click Connect using SSH. That logs in as ubuntu, and sudo works with no password.
Then run: whoami && sudo -n true && ./deploy.sh main you@example.com"
fi
if ! as_root test -s "/etc/letsencrypt/live/$domain/fullchain.pem"; then
  if [[ -z $email && -t 0 ]]; then
    read -rp "Let's Encrypt contact email: " email
  fi
  [[ $email == ?*@?*.?* ]] || fail "Supply a contact email: ./deploy.sh main you@example.com"
fi

echo "Installing production prerequisites..."
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
apt() { as_root env DEBIAN_FRONTEND=noninteractive apt-get "$@"; }
apt update
apt install -y ca-certificates curl nginx certbot rsync
if [[ $(node --version 2>/dev/null || true) != v24.* ]]; then
  as_root install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key |
    as_root tee /etc/apt/keyrings/kayleedrew-nodesource.asc >/dev/null
  as_root chmod 0644 /etc/apt/keyrings/kayleedrew-nodesource.asc
  echo 'deb [signed-by=/etc/apt/keyrings/kayleedrew-nodesource.asc] https://deb.nodesource.com/node_24.x nodistro main' |
    as_root tee /etc/apt/sources.list.d/kayleedrew-node.list >/dev/null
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
  as_root install -m 0644 "deploy/$1.conf" "/etc/nginx/sites-available/$site"
  as_root ln -sfn "/etc/nginx/sites-available/$site" "/etc/nginx/sites-enabled/$site"
  as_root nginx -t
  as_root systemctl reload nginx
}
as_root install -d -m 0755 "$webroot"
as_root systemctl enable --now nginx
enable_site http
if ! as_root test -s "/etc/letsencrypt/live/$domain/fullchain.pem"; then
  echo "Requesting HTTPS for $domain. DNS must point here and TCP port 80 must be public."
  as_root certbot certonly --webroot -w "$webroot" --non-interactive --agree-tos \
    --email "$email" --cert-name "$domain" -d "$domain"
fi
as_root install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
as_root install -m 0755 deploy/reload-nginx.sh /etc/letsencrypt/renewal-hooks/deploy/kayleedrew
as_root systemctl enable --now certbot.timer
enable_site https

# Stage a complete, read-only release outside the user's home. The running
# service never sees npm replacing its dependencies during a rebuild.
as_root install -d -m 0755 "$base/releases"
release=$(as_root mktemp -d "$base/releases/game.XXXXXXXX")
as_root rsync -aR --safe-links --chown=root:root --chmod=Du=rwx,Dgo=rx,Fa+rX,Fgo-w \
  chapter-1/{dist,node_modules,server} chapter-{1,2,3}/{package.json,shared} "$release/"
as_root chmod 0755 "$release"
as_root install -m 0644 deploy/kayleedrew.service /etc/systemd/system/kayleedrew.service
as_root systemctl daemon-reload
as_root systemctl enable kayleedrew

activate() {
  as_root ln -sfn "$1" "$base/next" || return 1
  as_root mv -Tf "$base/next" "$base/current" || return 1
  as_root systemctl restart kayleedrew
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
    as_root rm -r -- "$old"
  fi
done
echo "Kaylee Drew is running at https://$domain/"
