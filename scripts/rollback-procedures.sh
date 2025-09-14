#!/bin/bash

# CryptoGuard Pro Rollback Procedures
# This script provides automated rollback capabilities for production deployments

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
LOG_FILE="/tmp/cryptoguard-rollback-$(date +%Y%m%d-%H%M%S).log"
BACKUP_DIR="/var/backups/cryptoguard"
DOCKER_COMPOSE_FILE="docker-compose.yml"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" | tee -a "$LOG_FILE"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" | tee -a "$LOG_FILE"
}

# Check if running as root for system operations
check_permissions() {
    if [[ $EUID -eq 0 ]]; then
        warning "Running as root. This is not recommended for normal operations."
    fi
}

# Validate environment
validate_environment() {
    log "Validating environment..."
    
    # Check if Docker is running
    if ! docker info >/dev/null 2>&1; then
        error "Docker is not running or not accessible"
        exit 1
    fi
    
    # Check if docker-compose is available
    if ! command -v docker-compose >/dev/null 2>&1; then
        error "docker-compose is not installed"
        exit 1
    fi
    
    # Check if backup directory exists
    if [[ ! -d "$BACKUP_DIR" ]]; then
        warning "Backup directory $BACKUP_DIR does not exist"
        mkdir -p "$BACKUP_DIR"
    fi
    
    success "Environment validation completed"
}

# List available versions for rollback
list_versions() {
    log "Available versions for rollback:"
    
    # List Docker images
    echo -e "\n${BLUE}Docker Images:${NC}"
    docker images cryptoguard-frontend --format "table {{.Tag}}\t{{.CreatedAt}}\t{{.Size}}"
    docker images cryptoguard-backend --format "table {{.Tag}}\t{{.CreatedAt}}\t{{.Size}}"
    
    # List backup files
    echo -e "\n${BLUE}Available Backups:${NC}"
    if [[ -d "$BACKUP_DIR" ]]; then
        ls -la "$BACKUP_DIR" | grep -E "cryptoguard-.*\.tar\.gz$" || echo "No backups found"
    fi
}

# Create backup before rollback
create_backup() {
    local backup_name="cryptoguard-pre-rollback-$(date +%Y%m%d-%H%M%S)"
    log "Creating backup: $backup_name"
    
    # Create backup directory
    mkdir -p "$BACKUP_DIR/$backup_name"
    
    # Backup current Docker images
    log "Backing up current Docker images..."
    docker save cryptoguard-frontend:latest | gzip > "$BACKUP_DIR/$backup_name/frontend-image.tar.gz"
    docker save cryptoguard-backend:latest | gzip > "$BACKUP_DIR/$backup_name/backend-image.tar.gz"
    
    # Backup configuration files
    log "Backing up configuration files..."
    tar -czf "$BACKUP_DIR/$backup_name/config-backup.tar.gz" \
        -C "$PROJECT_ROOT" \
        .env.production \
        docker-compose.yml \
        nginx/nginx.conf \
        2>/dev/null || warning "Some configuration files may not exist"
    
    # Backup database (if applicable)
    if docker-compose ps | grep -q database; then
        log "Backing up database..."
        docker-compose exec -T database pg_dump -U postgres cryptoguard | gzip > "$BACKUP_DIR/$backup_name/database-backup.sql.gz"
    fi
    
    success "Backup created: $BACKUP_DIR/$backup_name"
    echo "$BACKUP_DIR/$backup_name" > /tmp/cryptoguard-last-backup
}

# Stop current services
stop_services() {
    log "Stopping current services..."
    
    cd "$PROJECT_ROOT"
    
    # Stop Docker Compose services
    if [[ -f "$DOCKER_COMPOSE_FILE" ]]; then
        docker-compose down --remove-orphans
        success "Services stopped successfully"
    else
        warning "Docker Compose file not found, attempting to stop containers manually"
        docker stop $(docker ps -q --filter "name=cryptoguard") 2>/dev/null || true
    fi
}

# Rollback to specific version
rollback_to_version() {
    local target_version="$1"
    
    if [[ -z "$target_version" ]]; then
        error "Target version not specified"
        exit 1
    fi
    
    log "Rolling back to version: $target_version"
    
    # Check if target version exists
    if ! docker images | grep -q "cryptoguard-frontend.*$target_version"; then
        error "Frontend image for version $target_version not found"
        exit 1
    fi
    
    if ! docker images | grep -q "cryptoguard-backend.*$target_version"; then
        error "Backend image for version $target_version not found"
        exit 1
    fi
    
    # Update docker-compose to use target version
    log "Updating Docker Compose configuration..."
    sed -i.bak "s/cryptoguard-frontend:latest/cryptoguard-frontend:$target_version/g" "$PROJECT_ROOT/$DOCKER_COMPOSE_FILE"
    sed -i.bak "s/cryptoguard-backend:latest/cryptoguard-backend:$target_version/g" "$PROJECT_ROOT/$DOCKER_COMPOSE_FILE"
    
    # Start services with target version
    log "Starting services with version $target_version..."
    cd "$PROJECT_ROOT"
    docker-compose up -d
    
    success "Rollback to version $target_version completed"
}

# Rollback from backup
rollback_from_backup() {
    local backup_path="$1"
    
    if [[ -z "$backup_path" ]]; then
        error "Backup path not specified"
        exit 1
    fi
    
    if [[ ! -d "$backup_path" ]]; then
        error "Backup directory $backup_path does not exist"
        exit 1
    fi
    
    log "Rolling back from backup: $backup_path"
    
    # Restore Docker images
    if [[ -f "$backup_path/frontend-image.tar.gz" ]]; then
        log "Restoring frontend image..."
        gunzip -c "$backup_path/frontend-image.tar.gz" | docker load
    fi
    
    if [[ -f "$backup_path/backend-image.tar.gz" ]]; then
        log "Restoring backend image..."
        gunzip -c "$backup_path/backend-image.tar.gz" | docker load
    fi
    
    # Restore configuration files
    if [[ -f "$backup_path/config-backup.tar.gz" ]]; then
        log "Restoring configuration files..."
        tar -xzf "$backup_path/config-backup.tar.gz" -C "$PROJECT_ROOT"
    fi
    
    # Restore database
    if [[ -f "$backup_path/database-backup.sql.gz" ]] && docker-compose ps | grep -q database; then
        log "Restoring database..."
        gunzip -c "$backup_path/database-backup.sql.gz" | docker-compose exec -T database psql -U postgres cryptoguard
    fi
    
    # Start services
    log "Starting restored services..."
    cd "$PROJECT_ROOT"
    docker-compose up -d
    
    success "Rollback from backup completed"
}

# Health check after rollback
health_check() {
    log "Performing health check..."
    
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        log "Health check attempt $attempt/$max_attempts"
        
        # Check frontend
        if curl -f -s http://localhost:3000/api/health >/dev/null 2>&1; then
            success "Frontend health check passed"
            frontend_healthy=true
        else
            warning "Frontend health check failed"
            frontend_healthy=false
        fi
        
        # Check backend
        if curl -f -s http://localhost:8000/health >/dev/null 2>&1; then
            success "Backend health check passed"
            backend_healthy=true
        else
            warning "Backend health check failed"
            backend_healthy=false
        fi
        
        if [[ "$frontend_healthy" == true && "$backend_healthy" == true ]]; then
            success "All health checks passed"
            return 0
        fi
        
        sleep 10
        ((attempt++))
    done
    
    error "Health checks failed after $max_attempts attempts"
    return 1
}

# Verify rollback success
verify_rollback() {
    log "Verifying rollback success..."
    
    # Check if services are running
    if ! docker-compose ps | grep -q "Up"; then
        error "Services are not running properly"
        return 1
    fi
    
    # Perform health check
    if ! health_check; then
        error "Health check failed"
        return 1
    fi
    
    # Test critical functionality
    log "Testing critical functionality..."
    
    # Test encryption endpoint
    if curl -f -s -X POST http://localhost:8000/api/crypto/encrypt \
        -H "Content-Type: application/json" \
        -d '{"data":"test","algorithm":"AES-GCM","keySize":256}' >/dev/null 2>&1; then
        success "Encryption endpoint test passed"
    else
        warning "Encryption endpoint test failed"
    fi
    
    # Test frontend accessibility
    if curl -f -s http://localhost:3000 | grep -q "CryptoGuard"; then
        success "Frontend accessibility test passed"
    else
        warning "Frontend accessibility test failed"
    fi
    
    success "Rollback verification completed"
}

# Emergency rollback (fastest possible)
emergency_rollback() {
    log "EMERGENCY ROLLBACK INITIATED"
    
    # Use the last known good backup
    if [[ -f "/tmp/cryptoguard-last-backup" ]]; then
        local last_backup=$(cat /tmp/cryptoguard-last-backup)
        log "Using last backup: $last_backup"
        
        stop_services
        rollback_from_backup "$last_backup"
        
        if verify_rollback; then
            success "Emergency rollback completed successfully"
        else
            error "Emergency rollback failed - manual intervention required"
            exit 1
        fi
    else
        error "No previous backup found for emergency rollback"
        exit 1
    fi
}

# Show usage information
show_usage() {
    echo "CryptoGuard Pro Rollback Procedures"
    echo "Usage: $0 [COMMAND] [OPTIONS]"
    echo ""
    echo "Commands:"
    echo "  list                    List available versions and backups"
    echo "  backup                  Create backup of current state"
    echo "  rollback VERSION        Rollback to specific version"
    echo "  restore BACKUP_PATH     Restore from backup"
    echo "  emergency              Emergency rollback to last known good state"
    echo "  health                 Perform health check"
    echo "  verify                 Verify current deployment"
    echo ""
    echo "Examples:"
    echo "  $0 list"
    echo "  $0 backup"
    echo "  $0 rollback v1.2.3"
    echo "  $0 restore /var/backups/cryptoguard/backup-20240115-120000"
    echo "  $0 emergency"
}

# Main execution
main() {
    check_permissions
    validate_environment
    
    case "${1:-}" in
        "list")
            list_versions
            ;;
        "backup")
            create_backup
            ;;
        "rollback")
            if [[ -z "${2:-}" ]]; then
                error "Version not specified"
                show_usage
                exit 1
            fi
            create_backup
            stop_services
            rollback_to_version "$2"
            verify_rollback
            ;;
        "restore")
            if [[ -z "${2:-}" ]]; then
                error "Backup path not specified"
                show_usage
                exit 1
            fi
            create_backup
            stop_services
            rollback_from_backup "$2"
            verify_rollback
            ;;
        "emergency")
            emergency_rollback
            ;;
        "health")
            health_check
            ;;
        "verify")
            verify_rollback
            ;;
        "help"|"-h"|"--help")
            show_usage
            ;;
        *)
            error "Unknown command: ${1:-}"
            show_usage
            exit 1
            ;;
    esac
}

# Trap to ensure cleanup on exit
trap 'log "Rollback script completed. Log file: $LOG_FILE"' EXIT

# Run main function
main "$@"