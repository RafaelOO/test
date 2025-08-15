#!/bin/bash
#
# Setup OAuth Identity Providers in AWS Cognito
# This script applies Terraform configuration to add Google and GitHub OAuth providers
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
TERRAFORM_DIR="../terraform"
REGION="eu-central-1"

echo -e "${GREEN}🔐 Universal Stamps Protocol - OAuth Setup${NC}"
echo "=================================================="

# Check prerequisites
echo -e "\n${YELLOW}📋 Checking prerequisites...${NC}"

if ! command -v terraform &> /dev/null; then
    echo -e "${RED}❌ Terraform is not installed${NC}"
    exit 1
fi

if ! command -v aws &> /dev/null; then
    echo -e "${RED}❌ AWS CLI is not installed${NC}"
    exit 1
fi

# Check AWS credentials
if ! aws sts get-caller-identity &> /dev/null; then
    echo -e "${RED}❌ AWS credentials not configured${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Prerequisites met${NC}"

# Navigate to Terraform directory
cd "$TERRAFORM_DIR"

# Check if terraform.tfvars exists
if [ ! -f "terraform.tfvars" ]; then
    echo -e "\n${YELLOW}⚠️  terraform.tfvars not found${NC}"
    echo "Please create terraform.tfvars from terraform.tfvars.example"
    echo "and fill in your OAuth provider credentials:"
    echo ""
    echo "  cp terraform.tfvars.example terraform.tfvars"
    echo "  vi terraform.tfvars  # Edit with your OAuth credentials"
    echo ""
    exit 1
fi

# Initialize Terraform
echo -e "\n${YELLOW}🔧 Initializing Terraform...${NC}"
terraform init

# Validate configuration
echo -e "\n${YELLOW}✅ Validating Terraform configuration...${NC}"
terraform validate

# Plan the deployment
echo -e "\n${YELLOW}📋 Planning OAuth configuration...${NC}"
terraform plan -target="aws_cognito_identity_provider.google" \
               -target="aws_cognito_identity_provider.github" \
               -target="aws_secretsmanager_secret.oauth_providers" \
               -target="aws_secretsmanager_secret_version.oauth_providers" \
               -out="oauth-plan.tfplan"

# Confirm deployment
echo -e "\n${YELLOW}❓ Do you want to apply the OAuth configuration? [y/N]${NC}"
read -r response
if [[ ! "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
    echo -e "${YELLOW}⏸️  Deployment cancelled${NC}"
    exit 0
fi

# Apply the configuration
echo -e "\n${YELLOW}🚀 Applying OAuth configuration...${NC}"
terraform apply "oauth-plan.tfplan"

# Clean up plan file
rm -f oauth-plan.tfplan

echo -e "\n${GREEN}✅ OAuth configuration applied successfully!${NC}"

# Display outputs
echo -e "\n${YELLOW}📄 OAuth Configuration:${NC}"
terraform output -json oauth_configuration | jq .

echo -e "\n${GREEN}🎉 Setup Complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Update your application's environment variables:"
echo "   - COGNITO_REGION=${REGION}"
echo "   - COGNITO_USER_POOL_ID=$(terraform output -raw cognito_user_pool_id 2>/dev/null || echo 'Check outputs')"
echo "   - COGNITO_WEB_CLIENT_ID=$(terraform output -raw cognito_web_client_id 2>/dev/null || echo 'Check outputs')"
echo "   - COGNITO_DOMAIN=$(terraform output -raw cognito_oauth_domain 2>/dev/null || echo 'Check outputs')"
echo ""
echo "2. Configure your OAuth providers' callback URLs:"
echo "   - Google: $(terraform output -raw oauth_callback_urls 2>/dev/null | jq -r .google || echo 'Check outputs')"
echo "   - GitHub: $(terraform output -raw oauth_callback_urls 2>/dev/null | jq -r .github || echo 'Check outputs')"
echo ""
echo "3. Test the OAuth flow by running your application"