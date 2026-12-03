#!/usr/bin/env bash
# Restore a backup made by backup.sh. Usage (as root):
#   sudo bash deploy/restore.sh /var/backups/apotek-reza/20261203-0230            # into the live database
#   sudo bash deploy/restore.sh /var/backups/apotek-reza/20261203-0230 test_db    # into another database (dry run)
# Restoring the live database stops the workers and puts the site in maintenance mode while it runs.
set -euo pipefail
SRC=${1:?Folder cadangan, mis. /var/backups/apotek-reza/20261203-0230}
TARGET_DB=${2:-apotek_reza}
APP=/var/www/apotek_reza

(cd "$SRC" && sha256sum -c --quiet SHA256SUMS)

if [ "$TARGET_DB" != "apotek_reza" ]; then
  mysql -e "CREATE DATABASE IF NOT EXISTS \`$TARGET_DB\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  zcat "$SRC/database.sql.gz" | mysql "$TARGET_DB"
  echo "Dipulihkan ke database $TARGET_DB (situs tidak diubah)."
  exit 0
fi

read -r -p "Timpa database dan file unggahan LIVE dengan cadangan $SRC? Ketik YA: " ok
[ "$ok" = "YA" ] || { echo "Dibatalkan."; exit 1; }

cd "$APP/backend"
sudo -u www-data php artisan down --retry=60 || true
supervisorctl stop apotek-queue apotek-reverb

zcat "$SRC/database.sql.gz" | mysql apotek_reza
rm -rf storage/app.restore-old && mv storage/app storage/app.restore-old
tar -xzf "$SRC/storage.tar.gz" -C storage
setfacl -R -m u:www-data:rwX -m d:u:www-data:rwX storage/app

supervisorctl start apotek-queue apotek-reverb
sudo -u www-data php artisan up
echo "Selesai. File unggahan lama disimpan di storage/app.restore-old (hapus bila sudah yakin)."
