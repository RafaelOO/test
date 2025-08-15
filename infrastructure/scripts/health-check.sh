#!/bin/bash

# Universal Stamps Protocol Health Check Script
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
DOCKER_DIR="$PROJECT_ROOT/infrastructure/docker"

# Service endpoints
SERVICES=(
    "frontend:http://localhost:3000:Frontend Application"
    "api:http://localhost:3001/health:API Backend"
    "nginx:http://localhost:80/health:Nginx Proxy"
    "grafana:http://localhost:3002:Grafana Dashboard"
    "prometheus:http://localhost:9090:Prometheus Metrics"
)

# Docker services
DOCKER_SERVICES=(
    "usp-postgres:PostgreSQL Database"
    "usp-redis:Redis Cache"
    "usp-bitcoin-regtest:Bitcoin Regtest Node"
    "usp-api:API Backend"
    "usp-frontend:Frontend Application"
    "usp-nginx:Nginx Proxy"
    "usp-prometheus:Prometheus"
    "usp-grafana:Grafana"
    "usp-node-exporter:Node Exporter"
)

# Functions
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
}

info() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

success() {
    echo -e "${GREEN}✓ $1${NC}"
}

fail() {
    echo -e "${RED}✗ $1${NC}"
}

# Check if required tools are available
check_tools() {
    local tools=("curl" "jq" "docker")
    local missing_tools=()
    
    for tool in "${tools[@]}"; do
        if ! command -v "$tool" &> /dev/null; then
            missing_tools+=("$tool")
        fi
    done
    
    if [ ${#missing_tools[@]} -ne 0 ]; then
        error "Missing required tools: ${missing_tools[*]}"
        return 1
    fi
    
    return 0
}

# Check Docker container health
check_docker_containers() {
    log "Checking Docker containers..."
    echo ""
    
    local failed_containers=0
    
    for service_info in "${DOCKER_SERVICES[@]}"; do
        local container_name=${service_info%%:*}
        local service_desc=${service_info##*:}
        
        if docker ps --format "table {{.Names}}\t{{.Status}}" | grep -q "$container_name"; then
            local status=$(docker ps --format "{{.Status}}" --filter "name=$container_name")
            
            if echo "$status" | grep -q "Up\|healthy"; then
                success "$service_desc ($container_name): $status"
            else
                fail "$service_desc ($container_name): $status"
                ((failed_containers++))
            fi
        else
            fail "$service_desc ($container_name): Not running"
            ((failed_containers++))
        fi
    done
    
    echo ""
    return $failed_containers
}

# Check HTTP endpoints
check_http_endpoints() {
    log "Checking HTTP endpoints..."
    echo ""
    
    local failed_endpoints=0
    
    for service_info in "${SERVICES[@]}"; do
        local service_name=${service_info%%:*}
        local endpoint_url=$(echo "$service_info" | cut -d: -f2-3)
        local service_desc=${service_info##*:}
        
        info "Testing $service_desc ($endpoint_url)..."
        
        local response_code
        response_code=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 5 --max-time 10 "$endpoint_url" 2>/dev/null || echo "000")
        
        if [ "$response_code" = "200" ]; then
            success "$service_desc: HTTP $response_code"
        elif [ "$response_code" = "000" ]; then
            fail "$service_desc: Connection failed"
            ((failed_endpoints++))
        else
            warn "$service_desc: HTTP $response_code"
            ((failed_endpoints++))
        fi
    done
    
    echo ""
    return $failed_endpoints
}

# Check Bitcoin RPC connection
check_bitcoin_rpc() {
    log "Checking Bitcoin RPC connection..."
    
    local rpc_host="localhost"
    local rpc_port="18443"
    local rpc_user="admin"
    local rpc_pass="password"
    
    local rpc_response
    rpc_response=$(curl -s --connect-timeout 5 --max-time 10 \
        --data-binary '{"jsonrpc":"1.0","id":"healthcheck","method":"getblockchaininfo","params":[]}' \
        -H 'content-type: text/plain;' \
        "http://$rpc_user:$rpc_pass@$rpc_host:$rpc_port/" 2>/dev/null || echo "")
    
    if echo "$rpc_response" | jq -e '.result.chain' >/dev/null 2>&1; then
        local chain=$(echo "$rpc_response" | jq -r '.result.chain')
        local blocks=$(echo "$rpc_response" | jq -r '.result.blocks')
        success "Bitcoin RPC: Connected ($chain network, $blocks blocks)"
        return 0
    else
        fail "Bitcoin RPC: Connection failed or invalid response"
        return 1
    fi
}

# Check database connection
check_database() {
    log "Checking database connection..."
    
    local db_check
    db_check=$(docker exec usp-postgres pg_isready -U usp_user -d usp_database 2>/dev/null || echo "failed")
    
    if echo "$db_check" | grep -q "accepting connections"; then
        success "PostgreSQL: Database accepting connections"
        return 0
    else
        fail "PostgreSQL: Database not accepting connections"
        return 1
    fi
}

# Check Redis connection
check_redis() {
    log "Checking Redis connection..."
    
    local redis_check
    redis_check=$(docker exec usp-redis redis-cli ping 2>/dev/null || echo "failed")
    
    if [ "$redis_check" = "PONG" ]; then
        success "Redis: Connection successful"
        return 0
    else
        fail "Redis: Connection failed"
        return 1
    fi
}

# Check disk space
check_disk_space() {
    log "Checking disk space..."
    
    local disk_usage
    disk_usage=$(df -h "$PROJECT_ROOT" | awk 'NR==2 {print $5}' | sed 's/%//')
    
    if [ "$disk_usage" -lt 80 ]; then
        success "Disk space: ${disk_usage}% used (healthy)"
        return 0
    elif [ "$disk_usage" -lt 90 ]; then
        warn "Disk space: ${disk_usage}% used (warning)"
        return 0
    else
        fail "Disk space: ${disk_usage}% used (critical)"
        return 1
    fi
}

# Check memory usage
check_memory() {
    log "Checking memory usage..."
    
    if command -v free &> /dev/null; then
        local mem_usage
        mem_usage=$(free | awk 'NR==2 {printf "%.1f", $3/$2*100}')
        
        if (( $(echo "$mem_usage < 80" | bc -l) )); then
            success "Memory usage: ${mem_usage}% (healthy)"
            return 0
        elif (( $(echo "$mem_usage < 90" | bc -l) )); then
            warn "Memory usage: ${mem_usage}% (warning)"
            return 0
        else
            fail "Memory usage: ${mem_usage}% (critical)"
            return 1
        fi
    else
        info "Memory check: 'free' command not available"
        return 0
    fi
}

# Generate health report
generate_report() {
    local container_failures=$1
    local endpoint_failures=$2
    local bitcoin_rpc_status=$3
    local database_status=$4
    local redis_status=$5
    local disk_status=$6
    local memory_status=$7
    
    echo ""
    log "=== HEALTH CHECK SUMMARY ==="
    echo ""
    
    local total_checks=7
    local failed_checks=0
    
    # Count failures
    [ $container_failures -gt 0 ] && ((failed_checks++))
    [ $endpoint_failures -gt 0 ] && ((failed_checks++))
    [ $bitcoin_rpc_status -ne 0 ] && ((failed_checks++))
    [ $database_status -ne 0 ] && ((failed_checks++))
    [ $redis_status -ne 0 ] && ((failed_checks++))
    [ $disk_status -ne 0 ] && ((failed_checks++))
    [ $memory_status -ne 0 ] && ((failed_checks++))
    
    local passed_checks=$((total_checks - failed_checks))
    
    echo "Overall Status: $passed_checks/$total_checks checks passed"
    
    if [ $failed_checks -eq 0 ]; then
        success "All systems operational!"
        echo ""
        echo "🎉 Universal Stamps Protocol is running correctly!"
        return 0
    else
        error "Some systems need attention ($failed_checks failed checks)"
        echo ""
        echo "🚨 Please review the failed checks above"
        return 1
    fi
}

# Watch mode - continuous monitoring
watch_mode() {
    log "Starting continuous health monitoring..."
    log "Press Ctrl+C to stop"
    echo ""
    
    while true; do
        clear
        echo "=== USP Health Monitor - $(date) ==="
        echo ""
        
        main_check --quiet
        
        echo ""
        info "Next check in 30 seconds..."
        sleep 30
    done
}

# Main health check function
main_check() {
    local quiet_mode=false
    
    if [ "$1" = "--quiet" ]; then
        quiet_mode=true
    fi
    
    if [ "$quiet_mode" = false ]; then
        log "Starting Universal Stamps Protocol health check..."
        echo ""
    fi
    
    if ! check_tools; then
        error "Tool check failed"
        return 1
    fi
    
    # Run all checks
    check_docker_containers
    local container_failures=$?
    
    check_http_endpoints
    local endpoint_failures=$?
    
    check_bitcoin_rpc
    local bitcoin_rpc_status=$?
    
    check_database
    local database_status=$?
    
    check_redis
    local redis_status=$?
    
    check_disk_space
    local disk_status=$?
    
    check_memory
    local memory_status=$?
    
    # Generate final report
    generate_report $container_failures $endpoint_failures $bitcoin_rpc_status \
                   $database_status $redis_status $disk_status $memory_status
    
    return $?
}

# Parse command line arguments
case "${1:-check}" in
    "check")
        main_check
        ;;
    "watch")
        watch_mode
        ;;
    "containers")
        check_docker_containers
        ;;
    "endpoints")
        check_http_endpoints
        ;;
    "bitcoin")
        check_bitcoin_rpc
        ;;
    "database")
        check_database
        ;;
    "redis")
        check_redis
        ;;
    "resources")
        check_disk_space
        check_memory
        ;;
    "help")
        echo "Usage: $0 {check|watch|containers|endpoints|bitcoin|database|redis|resources|help}"
        echo ""
        echo "Commands:"
        echo "  check      - Run full health check (default)"
        echo "  watch      - Continuous monitoring mode"
        echo "  containers - Check Docker containers only"
        echo "  endpoints  - Check HTTP endpoints only"
        echo "  bitcoin    - Check Bitcoin RPC only"
        echo "  database   - Check PostgreSQL only"
        echo "  redis      - Check Redis only"
        echo "  resources  - Check disk and memory only"
        echo "  help       - Show this help message"
        ;;
    *)
        error "Unknown command: $1. Use '$0 help' for usage information."
        exit 1
        ;;
esac