#!/bin/bash
# Restore script for Stellar Insights database
# Usage: ./restore-backup.sh [backup-id|latest]

set -euo pipefail

BACKUP_ID="${1:-latest}"
S3_BUCKET="${S3_BUCKET:-stellar-insights-backups}"
RESTORE_DIR="${RESTORE_DIR:-./restore}"
DATABASE_URL="${DATABASE_URL:-postgresql://localhost/stellar_insights_restore}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

mkdir -p "$RESTORE_DIR"

log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*"
}

error() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $*" >&2
    exit 1
}

get_latest_backup() {
    log "Finding latest backup..."
    aws s3 ls "s3://$S3_BUCKET/full/" --recursive | sort | tail -n 1 | awk '{print $4}'
}

download_backup() {
    local backup_path="$1"
    local local_file="$RESTORE_DIR/backup_$TIMESTAMP.sql.gz"
    
    log "Downloading backup: $backup_path"
    aws s3 cp "s3://$S3_BUCKET/$backup_path" "$local_file"
    
    echo "$local_file"
}

verify_backup() {
    local backup_file="$1"
    
    log "Verifying backup integrity..."
    gunzip -t "$backup_file" || error "Backup file is corrupted"
    
    log "Backup verification passed"
}

restore_database() {
    local backup_file="$1"
    local sql_file="${backup_file%.gz}"
    
    log "Extracting backup..."
    gunzip -c "$backup_file" > "$sql_file"
    
    log "Creating restore database..."
    createdb stellar_insights_restore 2>/dev/null || true
    
    log "Restoring database (this may take several minutes)..."
    psql stellar_insights_restore < "$sql_file" || error "Database restore failed"
    
    log "Database restore completed"
}

verify_restore() {
    log "Verifying restored data..."
    
    local anchor_count=$(psql stellar_insights_restore -t -c "SELECT COUNT(*) FROM anchors;")
    local corridor_count=$(psql stellar_insights_restore -t -c "SELECT COUNT(*) FROM corridors;")
    
    log "Restored data:"
    log "  Anchors: $anchor_count"
    log "  Corridors: $corridor_count"
    
    if [ "$anchor_count" -eq 0 ]; then
        error "Restore verification failed: no anchors found"
    fi
    
    log "Restore verification passed"
}

# Main execution
if [ "$BACKUP_ID" = "latest" ]; then
    BACKUP_PATH=$(get_latest_backup)
else
    BACKUP_PATH="full/$BACKUP_ID.sql.gz"
fi

log "Starting restore process..."
log "Backup: $BACKUP_PATH"

BACKUP_FILE=$(download_backup "$BACKUP_PATH")
verify_backup "$BACKUP_FILE"
restore_database "$BACKUP_FILE"
verify_restore

log "Restore completed successfully"
log "Restored database: stellar_insights_restore"
log "To switch to restored database, update DATABASE_URL and restart application"
