#!/usr/bin/env bash
# Build a branch's frontend into the preview site (https://apotekreza-uji.duckdns.org).
# Usage on the server: bash /var/www/apotek_reza/deploy/preview.sh feat/landing-3d
# The preview talks to the production backend; only the SPA differs.
set -euo pipefail
BRANCH=${1:?Nama branch, mis. feat/landing-3d}
DIR=/var/www/apotek_reza_uji
REPO=https://github.com/wanfalrid/apotek_reza.git

[ -d "$DIR/.git" ] || git clone -q "$REPO" "$DIR"
cd "$DIR"
git fetch -q origin "$BRANCH"
git checkout -q -f -B preview "origin/$BRANCH"

KEY=$(grep '^REVERB_APP_KEY=' /var/www/apotek_reza/backend/.env | cut -d= -f2)
printf 'VITE_REVERB_APP_KEY=%s\n' "$KEY" > frontend/.env.production.local

cd frontend
npm ci --no-audit --no-fund --silent
npm run build --silent
sudo setfacl -R -m u:www-data:rX -m d:u:www-data:rX "$DIR/frontend/dist"
echo "Pratinjau diperbarui: $BRANCH @ $(git rev-parse --short HEAD)"
