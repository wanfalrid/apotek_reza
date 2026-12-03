#!/usr/bin/env bash
# One-time server setup for Apotek Reza on Ubuntu 24.04 (run as a sudo user, e.g. `ubuntu`).
# Installs Nginx, PHP 8.4-FPM, MySQL 8, Supervisor, Certbot, Composer, and a firewall.
# Safe to run again.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

sudo apt-get update -qq
sudo apt-get install -y -qq software-properties-common ca-certificates curl unzip git ufw acl

# PHP 8.4 (the locked dependencies need PHP >= 8.4.1; Ubuntu 24.04 ships 8.3).
if ! apt-cache policy | grep -q ondrej/php; then
  sudo add-apt-repository -y ppa:ondrej/php
  sudo apt-get update -qq
fi
sudo apt-get install -y -qq nginx mysql-server supervisor certbot python3-certbot-nginx \
  php8.4-fpm php8.4-cli php8.4-mysql php8.4-mbstring php8.4-xml php8.4-curl php8.4-zip \
  php8.4-bcmath php8.4-intl php8.4-gd php8.4-readline php8.4-opcache

# Composer
if ! command -v composer >/dev/null; then
  curl -sS https://getcomposer.org/installer | php -- --quiet
  sudo mv composer.phar /usr/local/bin/composer
fi

# Caddy (if present) would hold port 80.
if systemctl list-unit-files | grep -q '^caddy.service'; then
  sudo systemctl disable --now caddy || true
  sudo apt-get purge -y -qq caddy || true
fi

# Small-server tuning (2 GB RAM).
HERE="$(cd "$(dirname "$0")" && pwd)"
sudo cp "$HERE/mysql/apotek-reza.cnf" /etc/mysql/mysql.conf.d/zz-apotek-reza.cnf
sudo systemctl restart mysql

sudo sed -i \
  -e 's/^pm.max_children = .*/pm.max_children = 8/' \
  -e 's/^pm.start_servers = .*/pm.start_servers = 2/' \
  -e 's/^pm.min_spare_servers = .*/pm.min_spare_servers = 1/' \
  -e 's/^pm.max_spare_servers = .*/pm.max_spare_servers = 3/' \
  /etc/php/8.4/fpm/pool.d/www.conf
sudo sed -i -e 's/^upload_max_filesize = .*/upload_max_filesize = 10M/' -e 's/^post_max_size = .*/post_max_size = 12M/' \
  -e 's/^expose_php = .*/expose_php = Off/' /etc/php/8.4/fpm/php.ini
sudo systemctl restart php8.4-fpm

# Firewall: SSH, HTTP, HTTPS only (Reverb is reached through Nginx on 443).
sudo ufw allow OpenSSH >/dev/null
sudo ufw allow 'Nginx Full' >/dev/null
sudo ufw --force enable >/dev/null

echo "Provisioning selesai: $(php -v | head -1), $(mysql --version), $(nginx -v 2>&1)"
