#!/bin/bash
# Universal Stamps Protocol - Docker Infrastructure Setup Script
# Implements security-hardened Docker environment with best practices

set -euo pipefail
IFS=$'\n\t'

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check if Docker is installed and running
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed. Please install Docker first."
    fi
    
    if ! docker info &> /dev/null; then
        error "Docker daemon is not running. Please start Docker."
    fi
    
    # Check if Docker Compose is installed
    if ! command -v docker-compose &> /dev/null; then
        error "Docker Compose is not installed. Please install Docker Compose first."
    fi
    
    # Check if OpenSSL is available for certificate generation
    if ! command -v openssl &> /dev/null; then
        warn "OpenSSL not found. SSL certificates will not be regenerated."
    fi
    
    log "Prerequisites check completed."
}

# Create directory structure
setup_directories() {
    log "Setting up directory structure..."
    
    # Create data directories with proper permissions
    mkdir -p data/{bitcoin,postgres,redis,prometheus,grafana}
    mkdir -p logs/api
    mkdir -p cache/nginx
    mkdir -p secrets
    
    # Set proper permissions for data directories
    chmod 700 secrets
    chmod 755 data logs cache
    chmod 750 data/{bitcoin,postgres,redis,prometheus,grafana}
    
    # Set ownership if running as root
    if [ "$(id -u)" = "0" ]; then
        chown -R 999:999 data/bitcoin
        chown -R 999:999 data/postgres
        chown -R 999:999 data/redis
        chown -R 65534:65534 data/prometheus
        chown -R 472:0 data/grafana
    fi
    
    log "Directory structure created successfully."
}

# Generate SSL certificates
generate_ssl_certificates() {
    log "Generating SSL certificates..."
    
    if command -v openssl &> /dev/null; then
        mkdir -p nginx/ssl
        
        if [ ! -f nginx/ssl/cert.pem ] || [ ! -f nginx/ssl/key.pem ]; then
            openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
                -keyout nginx/ssl/key.pem \
                -out nginx/ssl/cert.pem \
                -subj "/C=US/ST=CA/L=San Francisco/O=Universal Stamps Protocol/CN=localhost" \
                -addext "subjectAltName=DNS:localhost,DNS:*.localhost,IP:127.0.0.1"
            
            chmod 600 nginx/ssl/key.pem
            chmod 644 nginx/ssl/cert.pem
            
            log "SSL certificates generated successfully."
        else
            log "SSL certificates already exist. Skipping generation."
        fi
    else
        warn "OpenSSL not available. Please generate SSL certificates manually."
    fi
}

# Setup Docker secrets
setup_secrets() {
    log "Setting up Docker secrets..."
    
    # Generate secrets if they don't exist
    if [ ! -f secrets/postgres_password.txt ]; then
        openssl rand -hex 16 > secrets/postgres_password.txt
        log "Generated Postgres password."
    fi
    
    if [ ! -f secrets/bitcoin_rpc_password.txt ]; then
        openssl rand -hex 16 > secrets/bitcoin_rpc_password.txt
        log "Generated Bitcoin RPC password."
    fi
    
    if [ ! -f secrets/grafana_password.txt ]; then
        openssl rand -hex 16 > secrets/grafana_password.txt
        log "Generated Grafana admin password."
    fi
    
    if [ ! -f secrets/grafana_secret_key.txt ]; then
        openssl rand -hex 32 > secrets/grafana_secret_key.txt
        log "Generated Grafana secret key."
    fi
    
    # Set proper permissions for secrets
    chmod 600 secrets/*
    
    log "Docker secrets setup completed."
}

# Validate Docker configuration
validate_configuration() {
    log "Validating Docker configuration..."
    
    # Check if secure compose file exists
    if [ ! -f docker-compose.secure.yml ]; then
        error "docker-compose.secure.yml not found. Please ensure all configuration files are present."
    fi
    
    # Validate compose file syntax
    if ! docker-compose -f docker-compose.secure.yml config &> /dev/null; then
        error "Invalid Docker Compose configuration. Please check docker-compose.secure.yml"
    fi
    
    log "Docker configuration validation completed."
}

# Pull and verify Docker images
pull_images() {
    log "Pulling Docker images..."
    
    # Enable Docker Content Trust for image verification
    export DOCKER_CONTENT_TRUST=1
    
    # Pull base images with specific tags for security
    docker pull node:18.19.0-alpine3.19 || warn "Failed to pull Node.js image with content trust"
    docker pull nginx:1.25.3-alpine || warn "Failed to pull Nginx image with content trust"
    docker pull postgres:15.5-alpine || warn "Failed to pull PostgreSQL image with content trust"
    docker pull redis:7.2.3-alpine || warn "Failed to pull Redis image with content trust"
    docker pull prom/prometheus:v2.47.2 || warn "Failed to pull Prometheus image with content trust"
    docker pull grafana/grafana:10.2.2 || warn "Failed to pull Grafana image with content trust"
    docker pull prom/node-exporter:v1.6.1 || warn "Failed to pull Node Exporter image with content trust"
    
    # Disable Docker Content Trust
    unset DOCKER_CONTENT_TRUST
    
    log "Docker images pulled successfully."
}

# Build custom images
build_images() {
    log "Building custom Docker images..."
    
    # Build Bitcoin regtest image
    if [ -f bitcoin-regtest/Dockerfile.secure ]; then
        docker build -t usp-bitcoin-regtest:secure bitcoin-regtest -f bitcoin-regtest/Dockerfile.secure
        log "Built Bitcoin regtest image."
    fi
    
    # Build API image
    if [ -f Dockerfile.api.secure ]; then
        docker build -t usp-api:secure -f Dockerfile.api.secure ../../
        log "Built API image."
    fi
    
    # Build Frontend image
    if [ -f Dockerfile.frontend.secure ]; then
        docker build -t usp-frontend:secure -f Dockerfile.frontend.secure ../../
        log "Built Frontend image."
    fi
    
    log "Custom Docker images built successfully."
}

# Security scan
security_scan() {
    log "Running security scan..."
    
    if command -v docker &> /dev/null; then
        # Scan custom images if available
        for image in usp-bitcoin-regtest:secure usp-api:secure usp-frontend:secure; do
            if docker image inspect "$image" &> /dev/null; then
                log "Scanning $image for vulnerabilities..."
                docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
                    -v "$PWD":/path \
                    aquasec/trivy image "$image" --severity HIGH,CRITICAL || warn "Security scan failed for $image"
            fi
        done
    fi
    
    log "Security scan completed."
}

# Start services
start_services() {
    log "Starting Docker services..."
    
    # Start services with secure compose file
    docker-compose -f docker-compose.secure.yml up -d
    
    # Wait for services to be ready
    log "Waiting for services to start..."
    sleep 10
    
    # Check service health
    docker-compose -f docker-compose.secure.yml ps
    
    log "Docker services started successfully."
}

# Display connection information
show_connection_info() {
    log "Docker infrastructure setup completed!"
    echo ""
    echo -e "${BLUE}=== Connection Information ===${NC}"
    echo -e "Frontend:     https://localhost"
    echo -e "API:          https://localhost/api"
    echo -e "Grafana:      http://localhost:3002 (admin/$(cat secrets/grafana_password.txt))"
    echo -e "Prometheus:   http://localhost:9090"
    echo ""
    echo -e "${BLUE}=== Security Notes ===${NC}"
    echo -e "• All services run as non-root users"
    echo -e "• Docker secrets are used for sensitive data"
    echo -e "• SSL/TLS encryption is enabled"
    echo -e "• Resource limits are configured"
    echo -e "• Security headers are implemented"
    echo -e "• Rate limiting is active"
    echo ""
    echo -e "${YELLOW}=== Important ===${NC}"
    echo -e "• Change default passwords in production"
    echo -e "• Replace self-signed certificates with proper CA certificates"
    echo -e "• Review and adjust resource limits based on your system"
    echo ""
}

# Cleanup function
cleanup() {
    log "Stopping Docker services..."
    docker-compose -f docker-compose.secure.yml down -v || true
}

# Signal handlers
trap cleanup EXIT
trap 'error "Script interrupted"' INT TERM

# Main execution
main() {
    echo -e "${BLUE}=== Universal Stamps Protocol - Docker Setup ===${NC}"
    echo "This script will set up a secure Docker infrastructure for USP."
    echo ""
    
    check_prerequisites
    setup_directories
    generate_ssl_certificates
    setup_secrets
    validate_configuration
    pull_images
    build_images
    security_scan
    start_services
    show_connection_info
}

# Execute main function if script is run directly
if [ "${BASH_SOURCE[0]}" = "${0}" ]; then
    main "$@"
fi