#!/usr/bin/env bash
set -euo pipefail

# Automated daily PostgreSQL backup for The Grand Hanthana VPS (run via host cron)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/grand-hanthana}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-grand-hanthana-postgres}"
DB_USER="${POSTGRES_USER:-hanthana}"
DB_NAME="${POSTGRES_DB:-grand_hanthana}"

mkdir -p "$BACKUP_DIR"
STAMP=$(date -u +"%Y%m%dT%H%M%SZ")
OUT_FILE="${BACKUP_DIR}/hanthana_${STAMP}.sql.gz"

docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" "$DB_NAME" | gzip -9 > "$OUT_FILE"
find "$BACKUP_DIR" -name "hanthana_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

echo "Backup written to $OUT_FILE"
