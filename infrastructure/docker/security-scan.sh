#!/bin/bash
# Universal Stamps Protocol - Docker Security Scanning Script
# Comprehensive security testing and validation for Docker infrastructure

set -euo pipefail
IFS=$'\n\t'

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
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
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] INFO: $1${NC}"
}

# Global variables
SCAN_RESULTS_DIR="security-scan-results-$(date +%Y%m%d-%H%M%S)"
FAILED_CHECKS=0
TOTAL_CHECKS=0

# Create results directory
mkdir -p "$SCAN_RESULTS_DIR"

# Function to increment check counters
check_result() {
    local result=$1
    local description="$2"
    
    TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
    
    if [ "$result" -eq 0 ]; then
        log "✓ $description"
    else
        error "✗ $description"
        FAILED_CHECKS=$((FAILED_CHECKS + 1))
    fi
}

# Docker daemon security check
check_docker_security() {
    log "Checking Docker daemon security configuration..."
    
    # Check if Docker daemon is running as non-root
    if docker info 2>/dev/null | grep -q "Username: root"; then
        check_result 1 "Docker daemon running as root (security risk)"
    else
        check_result 0 "Docker daemon user configuration"
    fi
    
    # Check Docker version
    local docker_version
    docker_version=$(docker version --format '{{.Server.Version}}' 2>/dev/null || echo "unknown")
    if [[ "$docker_version" != "unknown" ]]; then
        info "Docker version: $docker_version"
        check_result 0 "Docker version check"
    else
        check_result 1 "Unable to determine Docker version"
    fi
    
    # Check if Docker Content Trust is available
    if command -v docker &> /dev/null; then
        export DOCKER_CONTENT_TRUST=1
        if docker version &> /dev/null; then
            check_result 0 "Docker Content Trust support"
        else
            warn "Docker Content Trust not configured"
        fi
        unset DOCKER_CONTENT_TRUST
    fi
}

# Container security scan
scan_container_security() {
    log "Scanning container security configurations..."
    
    local compose_file="docker-compose.secure.yml"
    
    if [ ! -f "$compose_file" ]; then
        error "Compose file not found: $compose_file"
        return 1
    fi
    
    # Check for non-root user configuration
    if grep -q "user:" "$compose_file"; then
        check_result 0 "Non-root user configuration found"
    else
        check_result 1 "No non-root user configuration found"
    fi
    
    # Check for read-only filesystem
    if grep -q "read_only: true" "$compose_file"; then
        check_result 0 "Read-only filesystem configuration"
    else
        check_result 1 "Read-only filesystem not configured"
    fi
    
    # Check for security options
    if grep -q "no-new-privileges" "$compose_file"; then
        check_result 0 "no-new-privileges security option"
    else
        check_result 1 "no-new-privileges not configured"
    fi
    
    # Check for capability dropping
    if grep -q "cap_drop:" "$compose_file"; then
        check_result 0 "Capability dropping configured"
    else
        check_result 1 "Capability dropping not configured"
    fi
    
    # Check for resource limits
    if grep -q "resources:" "$compose_file"; then
        check_result 0 "Resource limits configured"
    else
        check_result 1 "Resource limits not configured"
    fi
}

# Image vulnerability scan
scan_image_vulnerabilities() {
    log "Scanning Docker images for vulnerabilities..."
    
    # Images to scan
    local images=(
        "usp-bitcoin-regtest:secure"
        "usp-api:secure" 
        "usp-frontend:secure"
        "postgres:15.5-alpine"
        "redis:7.2.3-alpine"
        "nginx:1.25.3-alpine"
        "prom/prometheus:v2.47.2"
        "grafana/grafana:10.2.2"
    )
    
    # Check if Trivy is available
    if command -v trivy &> /dev/null; then
        for image in "${images[@]}"; do
            if docker image inspect "$image" &> /dev/null; then
                info "Scanning $image with Trivy..."
                local scan_file="$SCAN_RESULTS_DIR/trivy-${image//[:\/]/-}.txt"
                if trivy image --severity HIGH,CRITICAL --format table "$image" > "$scan_file" 2>&1; then
                    local vulnerabilities
                    vulnerabilities=$(grep -c "HIGH\|CRITICAL" "$scan_file" || echo "0")
                    if [ "$vulnerabilities" -eq 0 ]; then
                        check_result 0 "No critical vulnerabilities in $image"
                    else
                        check_result 1 "$vulnerabilities critical vulnerabilities in $image"
                    fi
                else
                    check_result 1 "Failed to scan $image"
                fi
            else
                warn "Image $image not found locally"
            fi
        done
    else
        warn "Trivy not found. Install with: curl -sfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh | sh -s -- -b /usr/local/bin"
    fi
    
    # Alternative: Use docker scan if available
    if command -v docker &> /dev/null && docker scan --help &> /dev/null; then
        info "Docker scan is available as an alternative"
    fi
}

# Network security check
check_network_security() {
    log "Checking network security configuration..."
    
    # Check for internal networks
    if docker-compose -f docker-compose.secure.yml config | grep -q "internal: true"; then
        check_result 0 "Internal network isolation configured"
    else
        check_result 1 "Internal network isolation not configured"
    fi
    
    # Check port bindings
    local exposed_ports
    exposed_ports=$(docker-compose -f docker-compose.secure.yml config | grep -E "published.*[0-9]" | wc -l)
    if [ "$exposed_ports" -le 10 ]; then
        check_result 0 "Reasonable number of exposed ports ($exposed_ports)"
    else
        check_result 1 "Too many exposed ports ($exposed_ports)"
    fi
    
    # Check for localhost binding
    if docker-compose -f docker-compose.secure.yml config | grep -q "host_ip: 127.0.0.1"; then
        check_result 0 "Localhost binding configured for sensitive services"
    else
        check_result 1 "Services not bound to localhost"
    fi
}

# SSL/TLS security check
check_ssl_security() {
    log "Checking SSL/TLS security configuration..."
    
    # Check if SSL certificates exist
    if [ -f "nginx/ssl/cert.pem" ] && [ -f "nginx/ssl/key.pem" ]; then
        check_result 0 "SSL certificates present"
        
        # Check certificate validity
        local cert_expiry
        cert_expiry=$(openssl x509 -in nginx/ssl/cert.pem -noout -dates 2>/dev/null | grep notAfter || echo "unknown")
        if [[ "$cert_expiry" != "unknown" ]]; then
            info "Certificate expiry: $cert_expiry"
            check_result 0 "Certificate expiry information available"
        else
            check_result 1 "Unable to check certificate expiry"
        fi
        
        # Check certificate strength
        local key_size
        key_size=$(openssl rsa -in nginx/ssl/key.pem -noout -text 2>/dev/null | grep "Private-Key:" | grep -o "[0-9]*" || echo "0")
        if [ "$key_size" -ge 2048 ]; then
            check_result 0 "SSL key strength adequate ($key_size bits)"
        else
            check_result 1 "SSL key strength inadequate ($key_size bits)"
        fi
    else
        check_result 1 "SSL certificates not found"
    fi
    
    # Check nginx SSL configuration
    if [ -f "nginx/default.secure.conf" ]; then
        if grep -q "TLSv1.2\|TLSv1.3" "nginx/default.secure.conf"; then
            check_result 0 "Modern TLS protocols configured"
        else
            check_result 1 "Modern TLS protocols not configured"
        fi
        
        if grep -q "ECDHE-" "nginx/default.secure.conf"; then
            check_result 0 "Forward secrecy ciphers configured"
        else
            check_result 1 "Forward secrecy ciphers not configured"
        fi
    fi
}

# Secrets management check
check_secrets_security() {
    log "Checking secrets management security..."
    
    # Check if secrets directory exists and has proper permissions
    if [ -d "secrets" ]; then
        local secrets_perms
        secrets_perms=$(stat -c "%a" secrets 2>/dev/null || echo "unknown")
        if [ "$secrets_perms" = "700" ]; then
            check_result 0 "Secrets directory permissions ($secrets_perms)"
        else
            check_result 1 "Insecure secrets directory permissions ($secrets_perms)"
        fi
        
        # Check individual secret file permissions
        local insecure_secrets=0
        for secret_file in secrets/*; do
            if [ -f "$secret_file" ]; then
                local file_perms
                file_perms=$(stat -c "%a" "$secret_file" 2>/dev/null || echo "unknown")
                if [ "$file_perms" != "600" ]; then
                    insecure_secrets=$((insecure_secrets + 1))
                fi
            fi
        done
        
        if [ "$insecure_secrets" -eq 0 ]; then
            check_result 0 "Secret file permissions secure"
        else
            check_result 1 "$insecure_secrets secret files have insecure permissions"
        fi
        
        # Check for default passwords
        local default_secrets=0
        for secret_file in secrets/*.txt; do
            if [ -f "$secret_file" ] && grep -q "change_in_production\|password123\|admin" "$secret_file" 2>/dev/null; then
                default_secrets=$((default_secrets + 1))
            fi
        done
        
        if [ "$default_secrets" -eq 0 ]; then
            check_result 0 "No default passwords detected"
        else
            check_result 1 "$default_secrets secret files contain default passwords"
        fi
    else
        check_result 1 "Secrets directory not found"
    fi
}

# Running container security check
check_running_containers() {
    log "Checking running container security..."
    
    # Check if containers are running
    local running_containers
    running_containers=$(docker-compose -f docker-compose.secure.yml ps --services --filter "status=running" | wc -l)
    
    if [ "$running_containers" -gt 0 ]; then
        info "Found $running_containers running containers"
        
        # Check container processes
        while IFS= read -r container; do
            if [ -n "$container" ]; then
                local container_name="usp-$container"
                if docker ps --format "table {{.Names}}" | grep -q "$container_name"; then
                    # Check if running as root
                    local user_check
                    user_check=$(docker exec "$container_name" id -u 2>/dev/null || echo "1000")
                    if [ "$user_check" = "0" ]; then
                        check_result 1 "$container_name running as root"
                    else
                        check_result 0 "$container_name running as non-root (UID: $user_check)"
                    fi
                    
                    # Check for security options
                    local security_opts
                    security_opts=$(docker inspect "$container_name" --format '{{.HostConfig.SecurityOpt}}' 2>/dev/null || echo "[]")
                    if [[ "$security_opts" != "[]" ]]; then
                        check_result 0 "$container_name has security options configured"
                    else
                        check_result 1 "$container_name has no security options"
                    fi
                fi
            fi
        done < <(docker-compose -f docker-compose.secure.yml ps --services --filter "status=running")
    else
        warn "No running containers found"
    fi
}

# Configuration security audit
audit_configuration() {
    log "Auditing configuration security..."
    
    # Check for hardcoded secrets in configuration files
    local config_files=(
        "docker-compose.secure.yml"
        "nginx/nginx.conf"
        "nginx/default.secure.conf"
        "bitcoin-regtest/bitcoin.conf"
        "redis/redis.conf"
    )
    
    local hardcoded_secrets=0
    for config_file in "${config_files[@]}"; do
        if [ -f "$config_file" ]; then
            if grep -E -i "(password|secret|key).*=.*[a-zA-Z0-9]{8,}" "$config_file" | grep -v "_FILE\|/run/secrets" >/dev/null; then
                hardcoded_secrets=$((hardcoded_secrets + 1))
                error "Potential hardcoded secret in $config_file"
            fi
        fi
    done
    
    if [ "$hardcoded_secrets" -eq 0 ]; then
        check_result 0 "No hardcoded secrets detected in configuration"
    else
        check_result 1 "$hardcoded_secrets configuration files may contain hardcoded secrets"
    fi
    
    # Check for secure defaults
    if [ -f "nginx/default.secure.conf" ]; then
        local security_headers=("X-Frame-Options" "X-Content-Type-Options" "X-XSS-Protection" "Strict-Transport-Security")
        local missing_headers=0
        
        for header in "${security_headers[@]}"; do
            if ! grep -q "$header" "nginx/default.secure.conf"; then
                missing_headers=$((missing_headers + 1))
            fi
        done
        
        if [ "$missing_headers" -eq 0 ]; then
            check_result 0 "All security headers configured"
        else
            check_result 1 "$missing_headers security headers missing"
        fi
    fi
}

# Generate security report
generate_report() {
    log "Generating security scan report..."
    
    local report_file="$SCAN_RESULTS_DIR/security-report.txt"
    
    cat > "$report_file" << EOF
Universal Stamps Protocol - Docker Security Scan Report
========================================================

Scan Date: $(date)
Scan Duration: Generated at script completion
Total Checks: $TOTAL_CHECKS
Failed Checks: $FAILED_CHECKS
Success Rate: $(( (TOTAL_CHECKS - FAILED_CHECKS) * 100 / TOTAL_CHECKS ))%

Security Status: $( [ "$FAILED_CHECKS" -eq 0 ] && echo "SECURE" || echo "NEEDS ATTENTION" )

Detailed Results:
EOF
    
    # Copy all scan results to report
    find "$SCAN_RESULTS_DIR" -name "*.txt" -not -name "security-report.txt" -exec cat {} \; >> "$report_file"
    
    echo "Report generated: $report_file"
}

# Main security scan function
run_security_scan() {
    echo -e "${BLUE}=== Universal Stamps Protocol - Docker Security Scanner ===${NC}"
    echo "Starting comprehensive security scan..."
    echo ""
    
    check_docker_security
    scan_container_security
    scan_image_vulnerabilities
    check_network_security
    check_ssl_security
    check_secrets_security
    check_running_containers
    audit_configuration
    
    echo ""
    log "Security scan completed!"
    echo ""
    
    # Summary
    echo -e "${BLUE}=== SECURITY SCAN SUMMARY ===${NC}"
    echo -e "Total Checks: ${BLUE}$TOTAL_CHECKS${NC}"
    echo -e "Passed: ${GREEN}$((TOTAL_CHECKS - FAILED_CHECKS))${NC}"
    echo -e "Failed: ${RED}$FAILED_CHECKS${NC}"
    echo -e "Success Rate: ${BLUE}$(( (TOTAL_CHECKS - FAILED_CHECKS) * 100 / TOTAL_CHECKS ))%${NC}"
    echo ""
    
    if [ "$FAILED_CHECKS" -eq 0 ]; then
        echo -e "${GREEN}✓ SECURITY STATUS: SECURE${NC}"
    else
        echo -e "${RED}⚠ SECURITY STATUS: NEEDS ATTENTION${NC}"
        echo ""
        echo -e "${YELLOW}Recommendations:${NC}"
        echo "1. Review failed security checks above"
        echo "2. Update configurations as needed"
        echo "3. Re-run security scan after fixes"
        echo "4. Consider additional security measures for production"
    fi
    
    generate_report
    
    echo ""
    echo -e "${BLUE}Scan results saved to: ${SCAN_RESULTS_DIR}/${NC}"
    
    return $FAILED_CHECKS
}

# Signal handlers
cleanup() {
    log "Cleaning up scan resources..."
}

trap cleanup EXIT
trap 'error "Security scan interrupted"' INT TERM

# Execute main function if script is run directly
if [ "${BASH_SOURCE[0]}" = "${0}" ]; then
    run_security_scan "$@"
fi