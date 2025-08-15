#!/bin/bash

# Universal Stamps Protocol - Cognito Configuration Validation Script
# This script validates the Cognito configuration files and setup

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Script configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

log_info "Universal Stamps Protocol - Cognito Configuration Validation"
log_info "Project Root: $PROJECT_ROOT"

# Test 1: Check if all required files exist
log_info "Checking if all required files exist..."

required_files=(
    "infrastructure/terraform/cognito.tf"
    "infrastructure/terraform/outputs.tf"
    "infrastructure/cloudformation/cognito.yaml"
    "infrastructure/scripts/setup-cognito.sh"
    ".env.cognito"
    "docs/COGNITO-SETUP.md"
)

for file in "${required_files[@]}"; do
    if [[ -f "$PROJECT_ROOT/$file" ]]; then
        log_success "✓ $file exists"
    else
        log_error "✗ $file missing"
        exit 1
    fi
done

# Test 2: Check file permissions
log_info "Checking file permissions..."

if [[ -x "$PROJECT_ROOT/infrastructure/scripts/setup-cognito.sh" ]]; then
    log_success "✓ setup-cognito.sh is executable"
else
    log_warning "⚠ setup-cognito.sh is not executable"
    chmod +x "$PROJECT_ROOT/infrastructure/scripts/setup-cognito.sh"
    log_success "✓ Fixed permissions for setup-cognito.sh"
fi

# Test 3: Validate bash script syntax
log_info "Validating bash script syntax..."

if bash -n "$PROJECT_ROOT/infrastructure/scripts/setup-cognito.sh"; then
    log_success "✓ setup-cognito.sh syntax is valid"
else
    log_error "✗ setup-cognito.sh has syntax errors"
    exit 1
fi

# Test 4: Check if script help works
log_info "Testing script help function..."

if "$PROJECT_ROOT/infrastructure/scripts/setup-cognito.sh" --help > /dev/null 2>&1; then
    log_success "✓ setup-cognito.sh help function works"
else
    log_error "✗ setup-cognito.sh help function failed"
    exit 1
fi

# Test 5: Validate environment file format
log_info "Validating .env.cognito format..."

env_file="$PROJECT_ROOT/.env.cognito"
if grep -q "COGNITO_USER_POOL_ID=" "$env_file" && \
   grep -q "COGNITO_WEB_CLIENT_ID=" "$env_file" && \
   grep -q "COGNITO_REGION=" "$env_file"; then
    log_success "✓ .env.cognito has required variables"
else
    log_error "✗ .env.cognito missing required variables"
    exit 1
fi

# Test 6: Check Terraform file structure
log_info "Validating Terraform file structure..."

tf_file="$PROJECT_ROOT/infrastructure/terraform/cognito.tf"
if grep -q "resource \"aws_cognito_user_pool\"" "$tf_file" && \
   grep -q "resource \"aws_cognito_user_pool_client\"" "$tf_file" && \
   grep -q "resource \"aws_cognito_user_pool_domain\"" "$tf_file"; then
    log_success "✓ cognito.tf has required resources"
else
    log_error "✗ cognito.tf missing required resources"
    exit 1
fi

# Test 7: Check CloudFormation template structure
log_info "Validating CloudFormation template structure..."

cfn_file="$PROJECT_ROOT/infrastructure/cloudformation/cognito.yaml"
if grep -q "Type: AWS::Cognito::UserPool" "$cfn_file" && \
   grep -q "Type: AWS::Cognito::UserPoolClient" "$cfn_file" && \
   grep -q "Type: AWS::Cognito::UserPoolDomain" "$cfn_file"; then
    log_success "✓ cognito.yaml has required resources"
else
    log_error "✗ cognito.yaml missing required resources"
    exit 1
fi

# Test 8: Validate security configurations
log_info "Checking security configurations..."

# Check password policy in Terraform
if grep -q "minimum_length.*12" "$tf_file" && \
   grep -q "require_uppercase.*true" "$tf_file" && \
   grep -q "require_lowercase.*true" "$tf_file" && \
   grep -q "require_numbers.*true" "$tf_file" && \
   grep -q "require_symbols.*true" "$tf_file"; then
    log_success "✓ Terraform password policy meets requirements"
else
    log_error "✗ Terraform password policy doesn't meet requirements"
    exit 1
fi

# Check password policy in CloudFormation
if grep -q "MinimumLength.*12" "$cfn_file" && \
   grep -q "RequireUppercase.*true" "$cfn_file" && \
   grep -q "RequireLowercase.*true" "$cfn_file" && \
   grep -q "RequireNumbers.*true" "$cfn_file" && \
   grep -q "RequireSymbols.*true" "$cfn_file"; then
    log_success "✓ CloudFormation password policy meets requirements"
else
    log_error "✗ CloudFormation password policy doesn't meet requirements"
    exit 1
fi

# Test 9: Check MFA configuration
log_info "Checking MFA configuration..."

if grep -q "mfa_configuration.*OPTIONAL" "$tf_file" && \
   grep -q "software_token_mfa_configuration" "$tf_file"; then
    log_success "✓ MFA configuration is correct in Terraform"
else
    log_error "✗ MFA configuration is incorrect in Terraform"
    exit 1
fi

if grep -q "MfaConfiguration.*OPTIONAL" "$cfn_file" && \
   grep -q "SOFTWARE_TOKEN_MFA" "$cfn_file"; then
    log_success "✓ MFA configuration is correct in CloudFormation"
else
    log_error "✗ MFA configuration is incorrect in CloudFormation"
    exit 1
fi

# Test 10: Check custom attributes
log_info "Checking custom attributes configuration..."

custom_attrs=("role" "plan" "bitcoin_address")

for attr in "${custom_attrs[@]}"; do
    if grep -q "\"$attr\"" "$tf_file" && grep -q "\"$attr\"" "$cfn_file"; then
        log_success "✓ Custom attribute '$attr' found in both files"
    else
        log_error "✗ Custom attribute '$attr' missing"
        exit 1
    fi
done

# Test 11: Documentation completeness
log_info "Checking documentation completeness..."

doc_file="$PROJECT_ROOT/docs/COGNITO-SETUP.md"
required_sections=("Prerequisites" "Configuration Options" "Deployment Methods" "Testing Procedures" "Troubleshooting")

for section in "${required_sections[@]}"; do
    if grep -q "$section" "$doc_file"; then
        log_success "✓ Documentation section '$section' found"
    else
        log_error "✗ Documentation section '$section' missing"
        exit 1
    fi
done

# Test 12: Check output variables
log_info "Checking Terraform outputs..."

outputs_file="$PROJECT_ROOT/infrastructure/terraform/outputs.tf"
required_outputs=("cognito_user_pool_id" "cognito_web_client_id" "cognito_config")

for output in "${required_outputs[@]}"; do
    if grep -q "output \"$output\"" "$outputs_file"; then
        log_success "✓ Output '$output' found"
    else
        log_error "✗ Output '$output' missing"
        exit 1
    fi
done

# Final validation
log_info "Running final validation..."

# Check file sizes (ensure they're not empty)
for file in "${required_files[@]}"; do
    file_path="$PROJECT_ROOT/$file"
    if [[ -s "$file_path" ]]; then
        file_size=$(wc -c < "$file_path")
        log_success "✓ $file (${file_size} bytes)"
    else
        log_error "✗ $file is empty"
        exit 1
    fi
done

# Summary
log_success "🎉 All validation tests passed!"
log_info "Cognito configuration is ready for deployment"

cat << EOF

=== VALIDATION SUMMARY ===
✅ All required files present
✅ File permissions correct
✅ Script syntax valid
✅ Configuration format correct
✅ Security requirements met
✅ MFA properly configured
✅ Custom attributes defined
✅ Documentation complete
✅ Output variables defined
✅ Files are non-empty

Next Steps:
1. Review the generated configuration files
2. Update .env.cognito with actual values after deployment
3. Choose deployment method (CLI/Terraform/CloudFormation)
4. Run the setup script or deployment tool
5. Test the authentication flow

Deployment Commands:
- CLI: ./infrastructure/scripts/setup-cognito.sh --environment development
- Terraform: cd infrastructure/terraform && terraform apply
- CloudFormation: aws cloudformation deploy --template-file infrastructure/cloudformation/cognito.yaml

EOF