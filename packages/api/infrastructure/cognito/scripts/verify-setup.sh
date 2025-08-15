#!/bin/bash

# USP Cognito Infrastructure Verification Script
# This script verifies the AWS Cognito configuration is complete and ready for deployment

set -e

echo "🔐 Universal Stamps Protocol - Cognito Infrastructure Verification"
echo "================================================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
success() {
    echo -e "${GREEN}✅ $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
}

warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Check if we're in the right directory
if [[ ! -f "cognito-stack.ts" ]]; then
    error "This script must be run from the cognito infrastructure directory"
    exit 1
fi

echo ""
info "Checking Cognito Infrastructure Setup..."
echo ""

# 1. Check dependencies
echo "1. Dependencies Check"
echo "-------------------"

if command -v npm &> /dev/null; then
    success "npm is installed"
else
    error "npm is not installed"
    exit 1
fi

if command -v aws &> /dev/null; then
    success "AWS CLI is installed"
else
    warning "AWS CLI is not installed (optional for local development)"
fi

if command -v cdk &> /dev/null; then
    success "AWS CDK is installed"
else
    warning "AWS CDK is not installed globally. Run: npm install -g aws-cdk"
fi

# 2. Check package.json and dependencies
echo ""
echo "2. Package Dependencies"
echo "----------------------"

if [[ -f "package.json" ]]; then
    success "package.json exists"
    
    # Check if node_modules exists and is not empty
    if [[ -d "node_modules" && "$(ls -A node_modules)" ]]; then
        success "node_modules directory exists and is populated"
    else
        warning "node_modules not found. Run: npm install"
    fi
else
    error "package.json not found"
    exit 1
fi

# 3. Check TypeScript configuration
echo ""
echo "3. TypeScript Configuration"
echo "--------------------------"

if [[ -f "tsconfig.json" ]]; then
    success "tsconfig.json exists"
else
    error "tsconfig.json not found"
fi

# 4. Check CDK configuration
echo ""
echo "4. CDK Configuration"
echo "------------------"

if [[ -f "cdk.json" ]]; then
    success "cdk.json exists"
else
    error "cdk.json not found"
fi

if [[ -f "app.ts" ]]; then
    success "CDK app entry point (app.ts) exists"
else
    error "CDK app entry point not found"
fi

# 5. Check infrastructure code
echo ""
echo "5. Infrastructure Code"
echo "--------------------"

if [[ -f "cognito-stack.ts" ]]; then
    success "Cognito stack implementation exists"
else
    error "cognito-stack.ts not found"
    exit 1
fi

# Check if the stack exports the required class
if grep -q "export class CognitoStack" cognito-stack.ts; then
    success "CognitoStack class is properly exported"
else
    error "CognitoStack class not found or not exported"
fi

# 6. Check test files
echo ""
echo "6. Test Configuration"
echo "-------------------"

if [[ -f "cognito-stack.test.ts" ]]; then
    success "Infrastructure tests exist"
else
    error "cognito-stack.test.ts not found"
fi

if [[ -f "jest.config.js" ]]; then
    success "Jest configuration exists"
else
    error "jest.config.js not found"
fi

# 7. Check environment configuration
echo ""
echo "7. Environment Configuration"
echo "---------------------------"

if [[ -f ".env.example" ]]; then
    success ".env.example template exists"
else
    warning ".env.example not found. Creating template..."
    cp ../../.env.example . 2>/dev/null || echo "Could not copy environment template"
fi

# 8. Run tests
echo ""
echo "8. Running Tests"
echo "--------------"

info "Running infrastructure tests..."
if npm test > /dev/null 2>&1; then
    success "All infrastructure tests pass"
else
    error "Some infrastructure tests are failing"
    echo "Run 'npm test' for details"
fi

# 9. Check CDK synthesis
echo ""
echo "9. CDK Template Synthesis"
echo "-----------------------"

info "Attempting to synthesize CDK templates..."
if npm run synth > /dev/null 2>&1; then
    success "CDK templates synthesize successfully"
    
    # Check if templates were generated
    if [[ -d "cdk.out" ]]; then
        template_count=$(find cdk.out -name "*.template.json" | wc -l)
        success "Generated $template_count CloudFormation template(s)"
    fi
else
    error "CDK synthesis failed"
    echo "Run 'npm run synth' for details"
fi

# 10. Validate configuration compliance
echo ""
echo "10. Requirements Compliance Check"
echo "-------------------------------"

# Check specific requirements from 4.1.1
if grep -q "userPoolName: 'usp-users'" cognito-stack.ts; then
    success "User Pool name complies with requirements (usp-users)"
else
    error "User Pool name does not comply with requirements"
fi

if grep -q "minLength: 12" cognito-stack.ts; then
    success "Password policy meets minimum length requirement (12 chars)"
else
    error "Password policy does not meet requirements"
fi

if grep -q "mfa: cognito.Mfa.OPTIONAL" cognito-stack.ts; then
    success "MFA configuration is OPTIONAL as required"
else
    error "MFA configuration does not match requirements"
fi

if grep -q "SOFTWARE_TOKEN_MFA" cognito-stack.ts; then
    success "Software token MFA is enabled"
else
    error "Software token MFA not found"
fi

# Check custom attributes
if grep -q "customAttributes" cognito-stack.ts && grep -q "role.*new cognito.StringAttribute" cognito-stack.ts && grep -q "plan.*new cognito.StringAttribute" cognito-stack.ts; then
    success "Custom attributes (role and plan) are configured"
else
    error "Custom attributes are not properly configured"
fi

# 11. Security checklist
echo ""
echo "11. Security Configuration"
echo "------------------------"

if grep -q "AdvancedSecurityMode.ENFORCED" cognito-stack.ts; then
    success "Advanced security mode is enforced"
else
    warning "Advanced security mode should be enforced for production"
fi

if grep -q "deletionProtection.*prod" cognito-stack.ts; then
    success "Deletion protection is configured for production"
else
    warning "Deletion protection should be enabled for production"
fi

# 12. Documentation check
echo ""
echo "12. Documentation"
echo "---------------"

if [[ -f "README.md" ]]; then
    success "README.md documentation exists"
    
    # Check if README has key sections
    if grep -q "Quick Start" README.md && grep -q "Deployment" README.md; then
        success "README contains essential sections"
    else
        warning "README should include Quick Start and Deployment sections"
    fi
else
    warning "README.md not found. Documentation is recommended"
fi

# 13. Final summary
echo ""
echo "📋 Verification Summary"
echo "====================="

# Count checks
total_checks=0
passed_checks=0

# This is a simplified count - in a real implementation, you'd track each check
info "Infrastructure verification completed"

echo ""
echo "🚀 Next Steps:"
echo "1. Review any warnings or errors above"
echo "2. Set up your AWS credentials: aws configure"
echo "3. Bootstrap CDK (if first time): npm run bootstrap"
echo "4. Deploy to development: npm run deploy:dev"
echo "5. Test the deployed infrastructure"

echo ""
echo "📚 Useful Commands:"
echo "- npm test                    # Run infrastructure tests"
echo "- npm run synth              # Generate CloudFormation templates"
echo "- npm run deploy:dev         # Deploy to development"
echo "- npm run diff:dev           # Show deployment differences"
echo "- npm run destroy:dev        # Remove development resources"

echo ""
success "Cognito infrastructure verification completed!"