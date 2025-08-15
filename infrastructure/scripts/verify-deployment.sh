#!/bin/bash

# Universal Stamps Protocol Deployment Verification Script
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
DOCKER_DIR="$PROJECT_ROOT/infrastructure/docker"

# Default URLs for testing
FRONTEND_URL="${1:-http://localhost:3000}"
API_URL="${2:-http://localhost:3001}"
NGINX_URL="${3:-http://localhost:80}"

# Functions
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    return 1
}

info() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

success() {
    echo -e "${GREEN}✓ $1${NC}"
}

failure() {
    echo -e "${RED}✗ $1${NC}"
    return 1
}

# Check if URL is accessible
check_url() {
    local url=$1
    local expected_status=${2:-200}
    local timeout=${3:-10}
    
    if curl -s -f --max-time $timeout -o /dev/null -w "%{http_code}" "$url" | grep -q "$expected_status"; then
        return 0
    else
        return 1
    fi
}

# Check if service is running via Docker
check_docker_service() {
    local service_name=$1
    
    if docker compose -f "$DOCKER_DIR/docker-compose.yml" ps | grep "$service_name" | grep -q "Up\|healthy"; then
        return 0
    else
        return 1
    fi
}

# Check database connection
check_database() {
    info "Checking PostgreSQL database connection..."
    
    if docker compose -f "$DOCKER_DIR/docker-compose.yml" exec -T postgres pg_isready -U usp_user -d usp_database >/dev/null 2>&1; then
        success "PostgreSQL database is accessible"
        return 0
    else
        failure "PostgreSQL database is not accessible"
        return 1
    fi
}

# Check Redis connection
check_redis() {
    info "Checking Redis cache connection..."
    
    if docker compose -f "$DOCKER_DIR/docker-compose.yml" exec -T redis redis-cli ping >/dev/null 2>&1; then
        success "Redis cache is accessible"
        return 0
    else
        failure "Redis cache is not accessible"
        return 1
    fi
}

# Check Bitcoin node
check_bitcoin() {
    info "Checking Bitcoin node connection..."
    
    if docker compose -f "$DOCKER_DIR/docker-compose.yml" exec -T bitcoin-regtest bitcoin-cli -regtest -rpcuser=admin -rpcpassword=password getblockchaininfo >/dev/null 2>&1; then
        success "Bitcoin node is accessible"
        return 0
    else
        failure "Bitcoin node is not accessible"
        return 1
    fi
}

# Check API endpoints
check_api() {
    info "Checking API endpoints..."
    
    local failed_checks=0
    
    # Health check endpoint
    if check_url "$API_URL/health" 200 10; then
        success "API health endpoint is accessible"
    else
        failure "API health endpoint failed"
        ((failed_checks++))
    fi
    
    # API info endpoint
    if check_url "$API_URL/api" 200 10; then
        success "API info endpoint is accessible"
    else
        failure "API info endpoint failed"
        ((failed_checks++))
    fi
    
    # Stamps endpoint (should return empty array or data)
    if check_url "$API_URL/api/stamps" 200 10; then
        success "API stamps endpoint is accessible"
    else
        failure "API stamps endpoint failed"
        ((failed_checks++))
    fi
    
    return $failed_checks
}

# Check frontend
check_frontend() {
    info "Checking frontend application..."
    
    local failed_checks=0
    
    # Main page
    if check_url "$FRONTEND_URL" 200 10; then
        success "Frontend main page is accessible"
    else
        failure "Frontend main page failed"
        ((failed_checks++))
    fi
    
    # Check if it's a React app (look for React-specific content)
    if curl -s "$FRONTEND_URL" | grep -q "react\|React\|root"; then
        success "Frontend appears to be a React application"
    else
        warn "Frontend may not be a React application"
    fi
    
    return $failed_checks
}

# Check reverse proxy
check_nginx() {
    info "Checking Nginx reverse proxy..."
    
    local failed_checks=0
    
    # Nginx health
    if check_url "$NGINX_URL/health" 200 10; then
        success "Nginx health endpoint is accessible"
    else
        failure "Nginx health endpoint failed"
        ((failed_checks++))
    fi
    
    # Check if requests are being proxied correctly
    if check_url "$NGINX_URL/api/health" 200 10; then
        success "Nginx API proxy is working"
    else
        failure "Nginx API proxy failed"
        ((failed_checks++))
    fi
    
    return $failed_checks
}

# Check monitoring services
check_monitoring() {
    info "Checking monitoring services..."
    
    local failed_checks=0
    
    # Prometheus
    if check_url "http://localhost:9090/-/ready" 200 10; then
        success "Prometheus is accessible"
    else
        failure "Prometheus is not accessible"
        ((failed_checks++))
    fi
    
    # Grafana
    if check_url "http://localhost:3002/api/health" 200 10; then
        success "Grafana is accessible"
    else
        failure "Grafana is not accessible"
        ((failed_checks++))
    fi
    
    return $failed_checks
}

# Check security headers
check_security() {
    info "Checking security headers..."
    
    local failed_checks=0
    
    # Check for security headers
    local headers=$(curl -s -I "$API_URL/health")
    
    if echo "$headers" | grep -qi "x-content-type-options"; then
        success "X-Content-Type-Options header present"
    else
        failure "X-Content-Type-Options header missing"
        ((failed_checks++))
    fi
    
    if echo "$headers" | grep -qi "x-frame-options"; then
        success "X-Frame-Options header present"
    else
        failure "X-Frame-Options header missing"
        ((failed_checks++))
    fi
    
    if echo "$headers" | grep -qi "strict-transport-security"; then
        success "Strict-Transport-Security header present"
    elif [[ "$API_URL" == https* ]]; then
        failure "Strict-Transport-Security header missing for HTTPS"
        ((failed_checks++))
    else
        warn "Strict-Transport-Security header not expected for HTTP"
    fi
    
    return $failed_checks
}

# Check file upload functionality
check_file_upload() {
    info "Checking file upload functionality..."
    
    # Create a small test image
    local test_image="/tmp/test_upload.png"
    
    # Create a simple 1x1 PNG image
    echo -n -e '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x04\x00\x00\x00\xb5\x1c\x0c\x02\x00\x00\x00\x0bIDATx\x9cc\xf8\x00\x00\x00\x01\x00\x01\x00\x00\x00\x00IEND\xaeB`\x82' > "$test_image"
    
    # Test upload endpoint
    local upload_response=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API_URL/api/stamps/upload" -F "file=@$test_image" -F "title=Test Upload" 2>/dev/null || echo "000")
    
    # Cleanup
    rm -f "$test_image"
    
    if [[ "$upload_response" == "200" || "$upload_response" == "201" ]]; then
        success "File upload endpoint is working"
        return 0
    else
        failure "File upload endpoint failed (HTTP $upload_response)"
        return 1
    fi
}

# Performance test
check_performance() {
    info "Running basic performance test..."
    
    local api_response_time=$(curl -s -o /dev/null -w "%{time_total}" "$API_URL/health")
    local frontend_response_time=$(curl -s -o /dev/null -w "%{time_total}" "$FRONTEND_URL")
    
    # Convert to milliseconds
    api_ms=$(echo "$api_response_time * 1000" | bc -l | cut -d. -f1)
    frontend_ms=$(echo "$frontend_response_time * 1000" | bc -l | cut -d. -f1)
    
    if [[ $api_ms -lt 500 ]]; then
        success "API response time is good (${api_ms}ms)"
    else
        warn "API response time is slow (${api_ms}ms)"
    fi
    
    if [[ $frontend_ms -lt 2000 ]]; then
        success "Frontend response time is good (${frontend_ms}ms)"
    else
        warn "Frontend response time is slow (${frontend_ms}ms)"
    fi
}

# Check resource usage
check_resources() {
    info "Checking container resource usage..."
    
    cd "$DOCKER_DIR"
    
    # Get container stats
    local stats=$(docker compose ps --format json 2>/dev/null | jq -r '.[].Name' 2>/dev/null)
    
    if [[ -n "$stats" ]]; then
        success "Container resource monitoring available"
        
        # Show CPU and memory usage
        echo "Container resource usage:"
        docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}" $(docker compose ps -q) 2>/dev/null | head -10
    else
        warn "Container resource monitoring not available"
    fi
}

# Main verification function
main() {
    log "Starting Universal Stamps Protocol deployment verification..."
    echo ""
    
    local total_checks=0
    local failed_checks=0
    
    # Infrastructure checks
    log "=== Infrastructure Checks ==="
    
    # Docker services
    info "Checking Docker services..."
    services=("postgres" "redis" "bitcoin-regtest" "api" "frontend" "nginx")
    for service in "${services[@]}"; do
        ((total_checks++))
        if check_docker_service "$service"; then
            success "$service container is running"
        else
            failure "$service container is not running"
            ((failed_checks++))
        fi
    done
    echo ""
    
    # Database and cache
    log "=== Database and Cache Checks ==="
    ((total_checks++))
    check_database || ((failed_checks++))
    
    ((total_checks++))
    check_redis || ((failed_checks++))
    
    ((total_checks++))
    check_bitcoin || ((failed_checks++))
    echo ""
    
    # Application checks
    log "=== Application Checks ==="
    ((total_checks++))
    check_api || ((failed_checks+=$?))
    
    ((total_checks++))
    check_frontend || ((failed_checks+=$?))
    
    ((total_checks++))
    check_nginx || ((failed_checks+=$?))
    echo ""
    
    # Monitoring checks
    log "=== Monitoring Checks ==="
    ((total_checks++))
    check_monitoring || ((failed_checks+=$?))
    echo ""
    
    # Security checks
    log "=== Security Checks ==="
    ((total_checks++))
    check_security || ((failed_checks+=$?))
    echo ""
    
    # Functionality checks
    log "=== Functionality Checks ==="
    ((total_checks++))
    check_file_upload || ((failed_checks++))
    echo ""
    
    # Performance checks
    log "=== Performance Checks ==="
    check_performance
    echo ""
    
    # Resource checks
    log "=== Resource Usage ==="
    check_resources
    echo ""
    
    # Summary
    log "=== Verification Summary ==="
    local passed_checks=$((total_checks - failed_checks))
    
    if [[ $failed_checks -eq 0 ]]; then
        success "All $total_checks verification checks passed! 🎉"
        log "Universal Stamps Protocol deployment is healthy and ready for use."
        echo ""
        log "Access your application at:"
        log "  Frontend: $FRONTEND_URL"
        log "  API:      $API_URL"
        log "  Proxy:    $NGINX_URL"
        log "  Grafana:  http://localhost:3002 (admin/admin)"
        echo ""
        exit 0
    else
        error "$failed_checks out of $total_checks checks failed."
        warn "Please review the failed checks and fix the issues before proceeding."
        echo ""
        log "Common troubleshooting steps:"
        log "1. Check container logs: docker compose -f $DOCKER_DIR/docker-compose.yml logs [service]"
        log "2. Restart failed services: docker compose -f $DOCKER_DIR/docker-compose.yml restart [service]"
        log "3. Check resource usage: docker stats"
        log "4. Verify environment configuration: cat $DOCKER_DIR/.env"
        echo ""
        exit 1
    fi
}

# Check dependencies
if ! command -v curl &> /dev/null; then
    error "curl is required for verification but not installed"
fi

if ! command -v docker &> /dev/null; then
    error "Docker is required for verification but not installed"
fi

if ! command -v bc &> /dev/null; then
    warn "bc is not installed, performance metrics will be limited"
fi

# Run main verification
main "$@"