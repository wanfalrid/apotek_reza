#!/usr/bin/env bash
# Daily backup of Apotek Reza: database, uploaded files (prescriptions, photos), and .env.
# Runs as root from /etc/cron.d/apotek-reza-backup. Keeps KEEP_DAYS days in BACKUP_DIR.
set -euo pipefail
umask 077

APP=/var/www/apotek_reza
BACKUP_DIR=${BACKUP_DIR:-/var/backups/apotek-reza}
KEEP_DAYS=${KEEP_DAYS:-14}
DB=${DB:-apotek_reza}
STAMP=$(date +%Y%m%d-%H%M)
OUT="$BACKUP_DIR/$STAMP"

mkdir -p "$OUT"
chmod 700 "$BACKUP_DIR"

# Consistent dump without locking the shop (InnoDB), via the root socket (no password needed).
mysqldump --single-transaction --quick --routines --triggers --no-tablespaces --default-character-set=utf8mb4 "$DB" \
  | gzip -9 > "$OUT/database.sql.gz"

# Uploaded files: prescriptions, delivery proofs and chat photos (private), product photos (public).
tar -czf "$OUT/storage.tar.gz" -C "$APP/backend/storage" app
cp "$APP/backend/.env" "$OUT/env"

# Verify before trusting it.
gzip -t "$OUT/database.sql.gz"
tar -tzf "$OUT/storage.tar.gz" >/dev/null
zcat "$OUT/database.sql.gz" | tail -1 | grep -q "Dump completed" || { echo "Dump tidak lengkap: $OUT" >&2; exit 1; }
(cd "$OUT" && sha256sum database.sql.gz storage.tar.gz env > SHA256SUMS)

# Retention.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +

echo "$(date '+%F %T') backup OK: $OUT ($(du -sh "$OUT" | cut -f1))"
