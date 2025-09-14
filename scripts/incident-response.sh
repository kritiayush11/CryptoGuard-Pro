#!/bin/bash

# CryptoGuard Pro Incident Response Script
# Automated incident detection, response, and recovery procedures

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
LOG_FILE="/tmp/cryptoguard-incident-$(date +%Y%m%d-%H%M%S).log"
API_BASE_URL="${API_BASE_URL:-http://localhost:3000}"
BACKEND_URL="${BACKEND_URL:-http://localhost:8000}"
ALERT_WEBHOOK="${ALERT_WEBHOOK:-}"
INCIDENT_ID="incident-$(date +%Y%m%d-%H%M%S)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${timestamp} [${level}] ${message}" | tee -a "$LOG_FILE"
}

log_info() { log "INFO" "$@"; }
log_warn() { log "WARN" "$@"; }
log_error() { log "ERROR" "$@"; }
log_success() { log "SUCCESS" "$@"; }

# Print colored output
print_status() {
    local color="$1"
    shift
    echo -e "${color}$*${NC}"
}

# Send alert notification
send_alert() {
    local severity="$1"
    local title="$2"
    local message="$3"
    
    if [[ -n "$ALERT_WEBHOOK" ]]; then
        curl -s -X POST "$ALERT_WEBHOOK" \
            -H "Content-Type: application/json" \
            -d "{
                \"incident_id\": \"$INCIDENT_ID\",
                \"severity\": \"$severity\",
                \"title\": \"$title\",
                \"message\": \"$message\",
                \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
            }" || log_warn "Failed to send alert notification"
    fi
    
    log_info "ALERT [$severity] $title: $message"
}

# Check if service is running
check_service() {
    local service_name="$1"
    local url="$2"
    local timeout="${3:-10}"
    
    log_info "Checking $service_name at $url..."
    
    if curl -sf --max-time "$timeout" "$url" > /dev/null 2>&1; then
        log_success "$service_name is responding"
        return 0
    else
        log_error "$service_name is not responding"
        return 1
    fi
}

# Get system metrics
get_system_metrics() {
    log_info "Collecting system metrics..."
    
    # CPU usage
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    
    # Memory usage
    local memory_info=$(free | grep Mem)
    local memory_total=$(echo "$memory_info" | awk '{print $2}')
    local memory_used=$(echo "$memory_info" | awk '{print $3}')
    local memory_percent=$(( memory_used * 100 / memory_total ))
    
    # Disk usage
    local disk_usage=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
    
    # Load average
    local load_avg=$(uptime | awk -F'load average:' '{print $2}')
    
    log_info "System Metrics:"
    log_info "  CPU Usage: ${cpu_usage}%"
    log_info "  Memory Usage: ${memory_percent}%"
    log_info "  Disk Usage: ${disk_usage}%"
    log_info "  Load Average: ${load_avg}"
    
    # Check for critical thresholds
    if (( $(echo "$cpu_usage > 90" | bc -l) )); then
        send_alert "critical" "High CPU Usage" "CPU usage is ${cpu_usage}%"
    fi
    
    if (( memory_percent > 90 )); then
        send_alert "critical" "High Memory Usage" "Memory usage is ${memory_percent}%"
    fi
    
    if (( disk_usage > 95 )); then
        send_alert "critical" "High Disk Usage" "Disk usage is ${disk_usage}%"
    fi
}

# Check application health
check_application_health() {
    log_info "Checking application health..."
    
    local frontend_healthy=false
    local backend_healthy=false
    
    # Check frontend
    if check_service "Frontend" "$API_BASE_URL/api/health" 10; then
        frontend_healthy=true
    fi
    
    # Check backend
    if check_service "Backend" "$BACKEND_URL/health" 10; then
        backend_healthy=true
    fi
    
    # Check database connectivity
    local db_response=$(curl -sf --max-time 10 "$BACKEND_URL/api/health/database" 2>/dev/null || echo "failed")
    if [[ "$db_response" != "failed" ]]; then
        log_success "Database connectivity check passed"
    else
        log_error "Database connectivity check failed"
        send_alert "high" "Database Connectivity Issue" "Unable to connect to database"
    fi
    
    # Overall health assessment
    if [[ "$frontend_healthy" == true && "$backend_healthy" == true ]]; then
        log_success "Application health check passed"
        return 0
    else
        log_error "Application health check failed"
        send_alert "critical" "Application Health Check Failed" "One or more services are not responding"
        return 1
    fi
}

# Check for errors and alerts
check_errors_and_alerts() {
    log_info "Checking for recent errors and alerts..."
    
    # Get error metrics
    local error_response=$(curl -sf --max-time 10 "$BACKEND_URL/api/metrics/errors" 2>/dev/null || echo "failed")
    
    if [[ "$error_response" != "failed" ]]; then
        local error_rate=$(echo "$error_response" | jq -r '.data.errorRate // 0' 2>/dev/null || echo "0")
        local total_errors=$(echo "$error_response" | jq -r '.data.totalErrors // 0' 2>/dev/null || echo "0")
        
        log_info "Error Rate: ${error_rate}"
        log_info "Total Errors (last hour): ${total_errors}"
        
        # Check error rate threshold
        if (( $(echo "$error_rate > 0.1" | bc -l) )); then
            send_alert "high" "High Error Rate" "Error rate is ${error_rate} (${total_errors} errors)"
        fi
    else
        log_warn "Unable to retrieve error metrics"
    fi
    
    # Get active alerts
    local alerts_response=$(curl -sf --max-time 10 "$BACKEND_URL/api/alerts?acknowledged=false" 2>/dev/null || echo "failed")
    
    if [[ "$alerts_response" != "failed" ]]; then
        local alert_count=$(echo "$alerts_response" | jq -r '.data.count // 0' 2>/dev/null || echo "0")
        log_info "Active Alerts: ${alert_count}"
        
        if (( alert_count > 0 )); then
            log_warn "There are $alert_count unacknowledged alerts"
            # Get alert details
            echo "$alerts_response" | jq -r '.data.alerts[]? | "  - [\(.severity)] \(.title): \(.message)"' 2>/dev/null || true
        fi
    else
        log_warn "Unable to retrieve alert information"
    fi
}

# Restart services
restart_services() {
    log_info "Restarting services..."
    
    # Check if we're in a Docker environment
    if command -v docker-compose &> /dev/null && [[ -f "$PROJECT_ROOT/docker-compose.yml" ]]; then
        log_info "Restarting Docker services..."
        cd "$PROJECT_ROOT"
        docker-compose restart
        sleep 10
        log_success "Docker services restarted"
    else
        log_info "Restarting services using npm..."
        
        # Kill existing processes
        pkill -f "next" || true
        pkill -f "uvicorn" || true
        sleep 5
        
        # Start frontend
        cd "$PROJECT_ROOT"
        nohup npm run start > /tmp/frontend.log 2>&1 &
        
        # Start backend
        cd "$PROJECT_ROOT/backend"
        nohup python -m uvicorn main:app --host 0.0.0.0 --port 8000 > /tmp/backend.log 2>&1 &
        
        sleep 15
        log_success "Services restarted"
    fi
}

# Create backup
create_emergency_backup() {
    log_info "Creating emergency backup..."
    
    local backup_response=$(curl -sf --max-time 30 -X POST "$API_BASE_URL/api/backup/sync" \
        -H "Content-Type: application/json" \
        -d "{
            \"id\": \"emergency-backup-$(date +%Y%m%d-%H%M%S)\",
            \"timestamp\": $(date +%s),
            \"type\": \"emergency\",
            \"version\": \"1.0.0\",
            \"size\": 0,
            \"checksum\": \"emergency\",
            \"data\": {},
            \"metadata\": {
                \"incident_id\": \"$INCIDENT_ID\",
                \"created_by\": \"incident-response-script\"
            }
        }" 2>/dev/null || echo "failed")
    
    if [[ "$backup_response" != "failed" ]]; then
        log_success "Emergency backup created"
    else
        log_error "Failed to create emergency backup"
    fi
}

# Collect diagnostic information
collect_diagnostics() {
    log_info "Collecting diagnostic information..."
    
    local diag_dir="/tmp/cryptoguard-diagnostics-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$diag_dir"
    
    # System information
    {
        echo "=== System Information ==="
        uname -a
        echo
        echo "=== CPU Information ==="
        lscpu
        echo
        echo "=== Memory Information ==="
        free -h
        echo
        echo "=== Disk Usage ==="
        df -h
        echo
        echo "=== Network Interfaces ==="
        ip addr show
        echo
        echo "=== Process List ==="
        ps aux | grep -E "(node|python|uvicorn|next)"
        echo
        echo "=== Port Usage ==="
        netstat -tlnp | grep -E "(3000|8000)"
    } > "$diag_dir/system-info.txt"
    
    # Application logs
    if [[ -f "/tmp/frontend.log" ]]; then
        cp "/tmp/frontend.log" "$diag_dir/"
    fi
    
    if [[ -f "/tmp/backend.log" ]]; then
        cp "/tmp/backend.log" "$diag_dir/"
    fi
    
    # Docker logs if available
    if command -v docker-compose &> /dev/null && [[ -f "$PROJECT_ROOT/docker-compose.yml" ]]; then
        cd "$PROJECT_ROOT"
        docker-compose logs --tail=1000 > "$diag_dir/docker-logs.txt" 2>&1 || true
    fi
    
    # Create archive
    tar -czf "${diag_dir}.tar.gz" -C "$(dirname "$diag_dir")" "$(basename "$diag_dir")"
    rm -rf "$diag_dir"
    
    log_success "Diagnostics collected: ${diag_dir}.tar.gz"
}

# Main incident response workflow
main() {
    local action="${1:-check}"
    
    print_status "$BLUE" "CryptoGuard Pro Incident Response"
    print_status "$BLUE" "=================================="
    print_status "$BLUE" "Incident ID: $INCIDENT_ID"
    print_status "$BLUE" "Log file: $LOG_FILE"
    echo
    
    case "$action" in
        "check")
            log_info "Starting health check..."
            get_system_metrics
            check_application_health
            check_errors_and_alerts
            log_success "Health check completed"
            ;;
            
        "restart")
            log_info "Starting service restart..."
            create_emergency_backup
            restart_services
            sleep 30
            check_application_health
            log_success "Service restart completed"
            ;;
            
        "recover")
            log_info "Starting full recovery procedure..."
            send_alert "critical" "Incident Response Started" "Full recovery procedure initiated"
            
            # Step 1: Collect diagnostics
            collect_diagnostics
            
            # Step 2: Create backup
            create_emergency_backup
            
            # Step 3: Restart services
            restart_services
            
            # Step 4: Wait and verify
            sleep 60
            
            # Step 5: Health check
            if check_application_health; then
                send_alert "info" "Recovery Successful" "Services have been restored"
                log_success "Recovery procedure completed successfully"
            else
                send_alert "critical" "Recovery Failed" "Services are still not responding"
                log_error "Recovery procedure failed"
                exit 1
            fi
            ;;
            
        "diagnostics")
            log_info "Collecting diagnostics only..."
            get_system_metrics
            collect_diagnostics
            log_success "Diagnostics collection completed"
            ;;
            
        *)
            echo "Usage: $0 {check|restart|recover|diagnostics}"
            echo
            echo "Commands:"
            echo "  check       - Perform health checks and monitoring"
            echo "  restart     - Restart services"
            echo "  recover     - Full recovery procedure (diagnostics + backup + restart)"
            echo "  diagnostics - Collect diagnostic information only"
            exit 1
            ;;
    esac
    
    echo
    print_status "$GREEN" "Incident response completed"
    print_status "$BLUE" "Log file: $LOG_FILE"
}

# Handle script interruption
trap 'log_error "Script interrupted"; exit 130' INT TERM

# Run main function
main "$@"