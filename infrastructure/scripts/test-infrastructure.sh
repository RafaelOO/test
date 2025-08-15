#!/bin/bash

# Universal Stamps Protocol Infrastructure Test Script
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
TERRAFORM_DIR="$PROJECT_ROOT/infrastructure/terraform"
SCRIPTS_DIR="$PROJECT_ROOT/infrastructure/scripts"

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

fail() {
    echo -e "${RED}✗ $1${NC}"
    return 1
}

# Test Docker configuration
test_docker_config() {
    log "Testing Docker configuration..."
    
    # Check if docker-compose.yml exists
    if [ -f "$DOCKER_DIR/docker-compose.yml" ]; then
        success "Docker Compose file exists"
    else
        fail "Docker Compose file not found"
    fi
    
    # Check if Dockerfiles exist
    local dockerfiles=("Dockerfile.api" "Dockerfile.frontend")
    for dockerfile in "${dockerfiles[@]}"; do
        if [ -f "$DOCKER_DIR/$dockerfile" ]; then
            success "$dockerfile exists"
        else
            fail "$dockerfile not found"
        fi
    done
    
    # Validate Docker Compose configuration
    cd "$DOCKER_DIR"
    if docker compose config --quiet 2>/dev/null; then
        success "Docker Compose configuration is valid"
    else
        fail "Docker Compose configuration is invalid"
    fi
    
    # Check environment file
    if [ -f "$DOCKER_DIR/.env.example" ]; then
        success "Environment example file exists"
    else
        fail "Environment example file not found"
    fi
    
    log "Docker configuration tests completed!"
}

# Test deployment scripts
test_deployment_scripts() {
    log "Testing deployment scripts..."
    
    local scripts=("deploy.sh" "health-check.sh")
    
    for script in "${scripts[@]}"; do
        local script_path="$SCRIPTS_DIR/$script"
        
        # Check if script exists
        if [ -f "$script_path" ]; then
            success "$script exists"
        else
            fail "$script not found"
        fi
        
        # Check if script is executable
        if [ -x "$script_path" ]; then
            success "$script is executable"
        else
            warn "$script is not executable, fixing..."
            chmod +x "$script_path"
        fi
        
        # Test script help/usage
        if "$script_path" help &>/dev/null; then
            success "$script help command works"
        else
            warn "$script help command failed (this might be normal)"
        fi
    done
    
    log "Deployment scripts tests completed!"
}

# Test CI/CD configuration
test_cicd_config() {
    log "Testing CI/CD configuration..."
    
    # Check GitHub Actions workflows
    local workflow_dir="$PROJECT_ROOT/.github/workflows"
    
    if [ -d "$workflow_dir" ]; then
        success "GitHub Actions workflow directory exists"
        
        local workflows=("ci.yml")
        for workflow in "${workflows[@]}"; do
            if [ -f "$workflow_dir/$workflow" ]; then
                success "$workflow exists"
                
                # Check for docker compose v2 syntax
                if grep -q "docker compose" "$workflow_dir/$workflow"; then
                    success "$workflow uses Docker Compose v2 syntax"
                else
                    warn "$workflow might be using old docker-compose syntax"
                fi
            else
                fail "$workflow not found"
            fi
        done
    else
        fail "GitHub Actions workflow directory not found"
    fi
    
    log "CI/CD configuration tests completed!"
}

# Test Terraform configuration
test_terraform_config() {
    log "Testing Terraform configuration..."
    
    if [ -d "$TERRAFORM_DIR" ]; then
        success "Terraform directory exists"
        
        # Check main files
        local tf_files=("main.tf" "variables.tf" "outputs.tf")
        for tf_file in "${tf_files[@]}"; do
            if [ -f "$TERRAFORM_DIR/$tf_file" ]; then
                success "$tf_file exists"
            else
                warn "$tf_file not found (might not be needed)"
            fi
        done
        
        # Validate Terraform syntax if terraform is available
        if command -v terraform &> /dev/null; then
            cd "$TERRAFORM_DIR"
            if terraform validate 2>/dev/null; then
                success "Terraform configuration is valid"
            else
                warn "Terraform validation failed (might need initialization)"
            fi
        else
            info "Terraform not available for validation"
        fi
    else
        fail "Terraform directory not found"
    fi
    
    log "Terraform configuration tests completed!"
}

# Test monitoring configuration
test_monitoring_config() {
    log "Testing monitoring configuration..."
    
    local monitoring_dir="$DOCKER_DIR/monitoring"
    
    if [ -d "$monitoring_dir" ]; then
        success "Monitoring directory exists"
        
        # Check Prometheus config
        if [ -f "$monitoring_dir/prometheus.yml" ]; then
            success "Prometheus configuration exists"
        else
            fail "Prometheus configuration not found"
        fi
        
        # Check Grafana config
        local grafana_dir="$monitoring_dir/grafana"
        if [ -d "$grafana_dir" ]; then
            success "Grafana configuration directory exists"
            
            if [ -d "$grafana_dir/provisioning" ]; then
                success "Grafana provisioning configuration exists"
            else
                warn "Grafana provisioning configuration not found"
            fi
        else
            fail "Grafana configuration directory not found"
        fi
    else
        fail "Monitoring directory not found"
    fi
    
    log "Monitoring configuration tests completed!"
}

# Test nginx configuration
test_nginx_config() {
    log "Testing Nginx configuration..."
    
    local nginx_dir="$DOCKER_DIR/nginx"
    
    if [ -d "$nginx_dir" ]; then
        success "Nginx directory exists"
        
        local nginx_files=("nginx.conf" "default.conf" "frontend.conf")
        for nginx_file in "${nginx_files[@]}"; do
            if [ -f "$nginx_dir/$nginx_file" ]; then
                success "$nginx_file exists"
            else
                warn "$nginx_file not found (might not be needed)"
            fi
        done
        
        # Check SSL directory
        if [ -d "$nginx_dir/ssl" ]; then
            success "Nginx SSL directory exists"
        else
            info "Nginx SSL directory not found (normal for development)"
        fi
    else
        fail "Nginx directory not found"
    fi
    
    log "Nginx configuration tests completed!"
}

# Generate test report
generate_report() {
    local total_tests=$1
    local failed_tests=$2
    
    echo ""
    log "=== INFRASTRUCTURE TEST SUMMARY ==="
    echo ""
    
    local passed_tests=$((total_tests - failed_tests))
    echo "Overall Status: $passed_tests/$total_tests tests passed"
    
    if [ $failed_tests -eq 0 ]; then
        success "All infrastructure tests passed!"
        echo ""
        echo "🎉 Universal Stamps Protocol infrastructure is ready!"
        echo ""
        echo "Next steps:"
        echo "1. Create .env file: cp infrastructure/docker/.env.example infrastructure/docker/.env"
        echo "2. Start services: ./infrastructure/scripts/deploy.sh deploy"
        echo "3. Run health check: ./infrastructure/scripts/health-check.sh check"
        return 0
    else
        error "Some infrastructure tests failed ($failed_tests failed tests)"
        echo ""
        echo "🚨 Please review the failed tests above"
        return 1
    fi
}

# Main test function
main() {
    log "Starting Universal Stamps Protocol infrastructure tests..."
    echo ""
    
    local total_tests=0
    local failed_tests=0
    
    # Run all tests
    test_docker_config || ((failed_tests++))
    ((total_tests++))
    echo ""
    
    test_deployment_scripts || ((failed_tests++))
    ((total_tests++))
    echo ""
    
    test_cicd_config || ((failed_tests++))
    ((total_tests++))
    echo ""
    
    test_terraform_config || ((failed_tests++))
    ((total_tests++))
    echo ""
    
    test_monitoring_config || ((failed_tests++))
    ((total_tests++))
    echo ""
    
    test_nginx_config || ((failed_tests++))
    ((total_tests++))
    echo ""
    
    # Generate final report
    generate_report $total_tests $failed_tests
    
    return $?
}

# Parse command line arguments
case "${1:-test}" in
    "test")
        main
        ;;
    "docker")
        test_docker_config
        ;;
    "scripts")
        test_deployment_scripts
        ;;
    "cicd")
        test_cicd_config
        ;;
    "terraform")
        test_terraform_config
        ;;
    "monitoring")
        test_monitoring_config
        ;;
    "nginx")
        test_nginx_config
        ;;
    "help")
        echo "Usage: $0 {test|docker|scripts|cicd|terraform|monitoring|nginx|help}"
        echo ""
        echo "Commands:"
        echo "  test       - Run all infrastructure tests (default)"
        echo "  docker     - Test Docker configuration only"
        echo "  scripts    - Test deployment scripts only"
        echo "  cicd       - Test CI/CD configuration only"
        echo "  terraform  - Test Terraform configuration only"
        echo "  monitoring - Test monitoring configuration only"
        echo "  nginx      - Test Nginx configuration only"
        echo "  help       - Show this help message"
        ;;
    *)
        error "Unknown command: $1. Use '$0 help' for usage information."
        exit 1
        ;;
esac