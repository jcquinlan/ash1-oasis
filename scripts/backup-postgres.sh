#!/bin/sh
set -euo pipefail

# =============================================================================
# PostgreSQL Backup Script
# =============================================================================
# Creates a timestamped pg_dump of the site database and the Umami database.
# Keeps the last 7 daily backups, pruning older ones.
#
# Expected environment variables:
#   POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
#
# Usage:
#   As a one-shot backup (from host via compose exec):
#     docker compose -f docker-compose.prod.yml exec db pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup.sql
#
#   From within the backup container:
#     /scripts/backup-postgres.sh
# =============================================================================

BACKUP_DIR="/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
KEEP_DAYS=7

export PGPASSWORD="${POSTGRES_PASSWORD}"

# backup_db <database> <file prefix>: dump one database to a timestamped file.
backup_db() {
  BACKUP_FILE="${BACKUP_DIR}/$2_${TIMESTAMP}.sql.gz"

  echo "Starting backup: ${BACKUP_FILE}"
  pg_dump -h db -U "${POSTGRES_USER}" -d "$1" | gzip > "${BACKUP_FILE}"

  if [ -s "${BACKUP_FILE}" ]; then
    SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
    echo "Backup complete: ${BACKUP_FILE} (${SIZE})"
  else
    echo "ERROR: Backup file is empty!" >&2
    rm -f "${BACKUP_FILE}"
    exit 1
  fi
}

backup_db "${POSTGRES_DB}" jamescq
backup_db umami umami # Umami analytics, see scripts/db/init/08-umami.sql

# Prune backups older than KEEP_DAYS
PRUNED=0
find "${BACKUP_DIR}" -name "*.sql.gz" -mtime +${KEEP_DAYS} -print -delete | while read -r f; do
  echo "Pruned old backup: ${f}"
  PRUNED=$((PRUNED + 1))
done

echo "Backup finished at $(date)"
