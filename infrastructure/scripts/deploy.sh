#!/bin/bash

# Universal Stamps Protocol Deployment Script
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
ENV_FILE="$DOCKER_DIR/.env"

# Functions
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

info() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

# Check dependencies
check_dependencies() {
    log "Checking dependencies..."
    
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed. Please install Docker and try again."
    fi
    
    if ! command -v docker &> /dev/null || ! docker compose version &> /dev/null; then
        error "Docker Compose is not installed or not available. Please install Docker Compose and try again."
    fi
    
    if ! command -v node &> /dev/null; then
        error "Node.js is not installed. Please install Node.js and try again."
    fi
    
    log "Dependencies check passed!"
}

# Setup environment file
setup_environment() {
    log "Setting up environment configuration..."
    
    if [ ! -f "$ENV_FILE" ]; then
        if [ -f "$DOCKER_DIR/.env.example" ]; then
            cp "$DOCKER_DIR/.env.example" "$ENV_FILE"
            warn "Created .env file from .env.example. Please review and update with your values."
        else
            error "Neither .env nor .env.example file found in $DOCKER_DIR"
        fi
    fi
    
    log "Environment configuration ready!"
}

# Build Docker images
build_images() {
    log "Building Docker images..."
    
    cd "$DOCKER_DIR"
    
    # Build custom images
    docker compose build --no-cache
    
    log "Docker images built successfully!"
}

# Setup volumes and networks
setup_infrastructure() {
    log "Setting up Docker infrastructure..."
    
    # Create volumes if they don't exist
    docker volume create usp_bitcoin_data || true
    docker volume create usp_postgres_data || true
    docker volume create usp_redis_data || true
    docker volume create usp_prometheus_data || true
    docker volume create usp_grafana_data || true
    
    log "Infrastructure setup complete!"
}

# Start services
start_services() {
    log "Starting USP services..."
    
    cd "$DOCKER_DIR"
    
    # Start core services first
    docker compose up -d postgres redis bitcoin-regtest
    
    # Wait for core services to be ready
    info "Waiting for core services to be ready..."
    sleep 30
    
    # Start application services
    docker compose up -d api frontend
    
    # Wait for application services
    info "Waiting for application services to be ready..."
    sleep 15
    
    # Start reverse proxy and monitoring
    docker compose up -d nginx prometheus grafana node-exporter
    
    log "All services started successfully!"
}

# Health checks
run_health_checks() {
    log "Running health checks..."
    
    local services=("postgres" "redis" "bitcoin-regtest" "api" "frontend" "nginx")
    local failed_services=()
    
    for service in "${services[@]}"; do
        info "Checking $service..."
        if ! docker compose ps | grep "$service" | grep -q "healthy\|Up"; then
            failed_services+=("$service")
        fi
    done
    
    if [ ${#failed_services[@]} -ne 0 ]; then
        error "Health checks failed for services: ${failed_services[*]}"
    fi
    
    log "All health checks passed!"
}

# Show deployment information
show_deployment_info() {
    log "Deployment completed successfully!"
    echo ""
    echo "=== USP Services ==="
    echo "Frontend:     http://localhost:3000"
    echo "API:          http://localhost:3001"
    echo "Nginx Proxy:  http://localhost:80"
    echo ""
    echo "=== Monitoring ==="
    echo "Grafana:      http://localhost:3002 (admin/admin)"
    echo "Prometheus:   http://localhost:9090"
    echo ""
    echo "=== Infrastructure ==="
    echo "Bitcoin RPC:  localhost:18443 (admin/password)"
    echo "PostgreSQL:   localhost:5432 (usp_user/usp_password)"
    echo "Redis:        localhost:6379"
    echo ""
    echo "=== Useful Commands ==="
    echo "View logs:    docker compose -f $DOCKER_DIR/docker-compose.yml logs -f [service]"
    echo "Restart:      docker compose -f $DOCKER_DIR/docker-compose.yml restart [service]"
    echo "Stop all:     docker compose -f $DOCKER_DIR/docker-compose.yml down"
    echo "Clean up:     docker compose -f $DOCKER_DIR/docker-compose.yml down -v"
}

# Cleanup function
cleanup() {
    log "Cleaning up deployment..."
    
    cd "$DOCKER_DIR"
    docker compose down
    
    # Optional: Remove volumes (uncomment if needed)
    # docker volume rm usp_bitcoin_data usp_postgres_data usp_redis_data usp_prometheus_data usp_grafana_data || true
    
    log "Cleanup completed!"
}

# Main deployment function
deploy() {
    log "Starting Universal Stamps Protocol deployment..."
    
    check_dependencies
    setup_environment
    build_images
    setup_infrastructure
    start_services
    
    # Give services time to fully start
    info "Waiting for all services to fully initialize..."
    sleep 45
    
    run_health_checks
    show_deployment_info
}

# Parse command line arguments
case "${1:-deploy}" in
    "deploy")
        deploy
        ;;
    "start")
        cd "$DOCKER_DIR" && docker compose up -d
        log "Services started!"
        ;;
    "stop")
        cd "$DOCKER_DIR" && docker compose down
        log "Services stopped!"
        ;;
    "restart")
        cd "$DOCKER_DIR" && docker compose restart
        log "Services restarted!"
        ;;
    "logs")
        cd "$DOCKER_DIR" && docker compose logs -f "${2:-}"
        ;;
    "status")
        cd "$DOCKER_DIR" && docker compose ps
        ;;
    "build")
        build_images
        ;;
    "clean")
        cleanup
        ;;
    "help")
        echo "Usage: $0 {deploy|start|stop|restart|logs|status|build|clean|help}"
        echo ""
        echo "Commands:"
        echo "  deploy   - Full deployment (default)"
        echo "  start    - Start services"
        echo "  stop     - Stop services"
        echo "  restart  - Restart services"
        echo "  logs     - Show logs (optional service name)"
        echo "  status   - Show service status"
        echo "  build    - Build Docker images"
        echo "  clean    - Stop and remove containers/volumes"
        echo "  help     - Show this help message"
        ;;
    *)
        error "Unknown command: $1. Use '$0 help' for usage information."
        ;;
esac