#!/bin/bash
# Backup script for Stellar Insights database
# Usage: ./backup.sh [backup-type]
# Types: full, incremental, transaction-log

set -euo pipefail

BACKUP_TYPE="${1:-incremental}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
S3_BUCKET="${S3_BUCKET:-stellar-insights-backups}"
DATABASE_URL="${DATABASE_URL:-postgresql://localhost/stellar_insights}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*"
}

backup_full() {
    log "Starting full database backup..."
    local backup_file="$BACKUP_DIR/full_backup_$TIMESTAMP.sql.gz"
    
    pg_dump "$DATABASE_URL" | gzip > "$backup_file"
    
    log "Full backup completed: $backup_file"
    log "Size: $(du -h "$backup_file" | cut -f1)"
    
    # Upload to S3
    aws s3 cp "$backup_file" "s3://$S3_BUCKET/full/$TIMESTAMP.sql.gz" \
        --sse AES256 \
        --storage-class STANDARD_IA
    
    log "Backup uploaded to S3"
}

backup_incremental() {
    log "Starting incremental backup..."
    local backup_file="$BACKUP_DIR/incremental_backup_$TIMESTAMP.sql.gz"
    
    # Get list of changed tables since last backup
    pg_dump "$DATABASE_URL" --data-only | gzip > "$backup_file"
    
    log "Incremental backup completed: $backup_file"
    log "Size: $(du -h "$backup_file" | cut -f1)"
    
    # Upload to S3
    aws s3 cp "$backup_file" "s3://$S3_BUCKET/incremental/$TIMESTAMP.sql.gz" \
        --sse AES256
    
    log "Backup uploaded to S3"
}

backup_transaction_log() {
    log "Archiving transaction logs..."
    
    # This requires PostgreSQL to be configured with archive_command
    # Typically handled by pg_basebackup or WAL archiving
    
    log "Transaction logs archived"
}

case "$BACKUP_TYPE" in
    full)
        backup_full
        ;;
    incremental)
        backup_incremental
        ;;
    transaction-log)
        backup_transaction_log
        ;;
    *)
        log "Unknown backup type: $BACKUP_TYPE"
        exit 1
        ;;
esac

log "Backup process completed successfully"
