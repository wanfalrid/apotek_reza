#!/usr/bin/env bash
# Pull the latest code and rebuild. Run on the server from /var/www/apotek_reza as the `ubuntu` user.
set -euo pipefail
cd "$(dirname "$0")/.."

git pull --ff-only

cd backend
composer install --no-dev --optimize-autoloader --no-interaction --quiet
php artisan migrate --force
php artisan storage:link >/dev/null 2>&1 || true
php artisan config:cache && php artisan route:cache && php artisan event:cache && php artisan view:cache >/dev/null 2>&1 || true
cd ..

cd frontend
npm ci --no-audit --no-fund --silent
npm run build --silent
cd ..

# PHP (www-data) reads the code; it and the deploy user write storage/ and bootstrap/cache/.
sudo setfacl -R -m u:www-data:rX -m d:u:www-data:rX backend frontend/dist
# Both the deploy user and PHP (www-data) may write here, including files created later.
for d in backend/storage backend/bootstrap/cache; do
  sudo setfacl -R -m u:www-data:rwX -m u:"$USER":rwX "$d"
  sudo setfacl -dR -m u:www-data:rwX -m u:"$USER":rwX "$d"
done

sudo systemctl reload php8.4-fpm
sudo supervisorctl restart apotek-queue apotek-reverb
echo "Deploy selesai."
