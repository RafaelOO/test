#!/bin/bash

# Universal Stamps Protocol - AWS Cognito Setup Script
# USP-101: Configure AWS Cognito User Pool for authentication system
#
# This script sets up AWS Cognito User Pool using AWS CLI
# Supports development, staging, and production environments

set -e  # Exit on any error
set -o pipefail  # Exit if any command in a pipe fails

# Script configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
CONFIG_DIR="$PROJECT_ROOT/config"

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

# Display help
show_help() {
    cat << EOF
AWS Cognito Setup Script for Universal Stamps Protocol

Usage: $0 [OPTIONS]

Options:
    -e, --environment   Environment (development|staging|production) [default: development]
    -r, --region       AWS region [default: us-east-1]
    -p, --project      Project name [default: usp]
    -m, --method       Deployment method (cli|terraform|cloudformation) [default: cli]
    --dry-run          Show what would be created without actually creating resources
    -h, --help         Show this help message
    -v, --verbose      Enable verbose output

Examples:
    $0 --environment staging --region us-east-1
    $0 --method terraform --environment production
    $0 --dry-run --environment development

Requirements:
    - AWS CLI v2 installed and configured
    - jq installed for JSON processing
    - Appropriate AWS permissions for Cognito operations

EOF
}

# Default values
ENVIRONMENT="development"
AWS_REGION="us-east-1"
PROJECT_NAME="usp"
DEPLOYMENT_METHOD="cli"
DRY_RUN=false
VERBOSE=false

# Parse command line arguments
parse_arguments() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -e|--environment)
                ENVIRONMENT="$2"
                shift 2
                ;;
            -r|--region)
                AWS_REGION="$2"
                shift 2
                ;;
            -p|--project)
                PROJECT_NAME="$2"
                shift 2
                ;;
            -m|--method)
                DEPLOYMENT_METHOD="$2"
                shift 2
                ;;
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            -v|--verbose)
                VERBOSE=true
                set -x
                shift
                ;;
            -h|--help)
                show_help
                exit 0
                ;;
            *)
                log_error "Unknown option: $1"
                show_help
                exit 1
                ;;
        esac
    done
}

# Validate inputs
validate_inputs() {
    log_info "Validating inputs..."
    
    # Validate environment
    if [[ ! "$ENVIRONMENT" =~ ^(development|staging|production)$ ]]; then
        log_error "Invalid environment: $ENVIRONMENT. Must be development, staging, or production."
        exit 1
    fi
    
    # Validate deployment method
    if [[ ! "$DEPLOYMENT_METHOD" =~ ^(cli|terraform|cloudformation)$ ]]; then
        log_error "Invalid deployment method: $DEPLOYMENT_METHOD. Must be cli, terraform, or cloudformation."
        exit 1
    fi
    
    log_success "Inputs validated successfully"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check AWS CLI
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed. Please install AWS CLI v2."
        exit 1
    fi
    
    # Check AWS CLI version
    aws_version=$(aws --version 2>&1 | cut -d/ -f2 | cut -d' ' -f1)
    if [[ ${aws_version%%.*} -lt 2 ]]; then
        log_warning "AWS CLI v2 is recommended. Current version: $aws_version"
    fi
    
    # Check jq
    if ! command -v jq &> /dev/null; then
        log_error "jq is not installed. Please install jq for JSON processing."
        exit 1
    fi
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials are not configured or invalid."
        exit 1
    fi
    
    local account_id=$(aws sts get-caller-identity --query Account --output text)
    local current_region=$(aws configure get region || echo "us-east-1")
    
    log_success "Prerequisites checked successfully"
    log_info "AWS Account ID: $account_id"
    log_info "Current AWS Region: $current_region"
    
    if [[ "$current_region" != "$AWS_REGION" ]]; then
        log_warning "Current AWS CLI region ($current_region) differs from specified region ($AWS_REGION)"
    fi
}

# Generate configuration values
generate_config() {
    log_info "Generating configuration..."
    
    # Generate random suffix for domain
    DOMAIN_SUFFIX=$(openssl rand -hex 4)
    USER_POOL_NAME="${PROJECT_NAME}-${ENVIRONMENT}-users"
    WEB_CLIENT_NAME="${PROJECT_NAME}-${ENVIRONMENT}-web-client"
    API_CLIENT_NAME="${PROJECT_NAME}-${ENVIRONMENT}-api-client"
    DOMAIN_PREFIX="${PROJECT_NAME}-${ENVIRONMENT}-auth-${DOMAIN_SUFFIX}"
    SMS_EXTERNAL_ID="${PROJECT_NAME}-${ENVIRONMENT}-cognito-sms"
    
    # Environment-specific configurations
    case $ENVIRONMENT in
        development)
            MFA_CONFIG="OPTIONAL"
            ADVANCED_SECURITY="AUDIT"
            CALLBACK_URLS="http://localhost:3000/callback"
            LOGOUT_URLS="http://localhost:3000/logout"
            ;;
        staging)
            MFA_CONFIG="OPTIONAL"
            ADVANCED_SECURITY="AUDIT"
            CALLBACK_URLS="http://localhost:3000/callback,https://staging.universalstamps.io/callback"
            LOGOUT_URLS="http://localhost:3000/logout,https://staging.universalstamps.io/logout"
            ;;
        production)
            MFA_CONFIG="OPTIONAL"
            ADVANCED_SECURITY="ENFORCED"
            CALLBACK_URLS="https://app.universalstamps.io/callback,https://www.universalstamps.io/callback"
            LOGOUT_URLS="https://app.universalstamps.io/logout,https://www.universalstamps.io/logout"
            ;;
    esac
    
    log_success "Configuration generated"
}

# Create IAM role for SMS
create_sms_role() {
    log_info "Creating IAM role for SMS MFA..."
    
    local role_name="${PROJECT_NAME}-${ENVIRONMENT}-cognito-sms-role"
    local trust_policy='{
        "Version": "2012-10-17",
        "Statement": [
            {
                "Effect": "Allow",
                "Principal": {
                    "Service": "cognito-idp.amazonaws.com"
                },
                "Action": "sts:AssumeRole",
                "Condition": {
                    "StringEquals": {
                        "sts:ExternalId": "'$SMS_EXTERNAL_ID'"
                    }
                }
            }
        ]
    }'
    
    local sms_policy='{
        "Version": "2012-10-17",
        "Statement": [
            {
                "Effect": "Allow",
                "Action": [
                    "sns:Publish"
                ],
                "Resource": "*"
            }
        ]
    }'
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create IAM role: $role_name"
        SMS_ROLE_ARN="arn:aws:iam::123456789012:role/$role_name"
        return
    fi
    
    # Create role
    aws iam create-role \
        --role-name "$role_name" \
        --assume-role-policy-document "$trust_policy" \
        --tags "Key=Name,Value=$role_name" \
               "Key=Environment,Value=$ENVIRONMENT" \
               "Key=Project,Value=Universal Stamps Protocol" \
        --region "$AWS_REGION" 2>/dev/null || {
        log_warning "IAM role $role_name may already exist, continuing..."
    }
    
    # Attach policy
    aws iam put-role-policy \
        --role-name "$role_name" \
        --policy-name SMSPolicy \
        --policy-document "$sms_policy" \
        --region "$AWS_REGION"
    
    # Get role ARN
    SMS_ROLE_ARN=$(aws iam get-role \
        --role-name "$role_name" \
        --query 'Role.Arn' \
        --output text \
        --region "$AWS_REGION")
    
    log_success "SMS role created: $SMS_ROLE_ARN"
}

# Create Cognito User Pool
create_user_pool() {
    log_info "Creating Cognito User Pool..."
    
    local user_pool_config='{
        "PoolName": "'$USER_POOL_NAME'",
        "AliasAttributes": ["email"],
        "AutoVerifiedAttributes": ["email"],
        "Policies": {
            "PasswordPolicy": {
                "MinimumLength": 12,
                "RequireUppercase": true,
                "RequireLowercase": true,
                "RequireNumbers": true,
                "RequireSymbols": true,
                "TemporaryPasswordValidityDays": 7
            }
        },
        "MfaConfiguration": "'$MFA_CONFIG'",
        "EnabledMfas": ["SOFTWARE_TOKEN_MFA", "SMS_MFA"],
        "SmsConfiguration": {
            "ExternalId": "'$SMS_EXTERNAL_ID'",
            "SnsCallerArn": "'$SMS_ROLE_ARN'"
        },
        "Schema": [
            {
                "Name": "email",
                "AttributeDataType": "String",
                "Required": true,
                "Mutable": true
            },
            {
                "Name": "role",
                "AttributeDataType": "String",
                "Required": false,
                "Mutable": false,
                "StringAttributeConstraints": {
                    "MinLength": "1",
                    "MaxLength": "50"
                }
            },
            {
                "Name": "plan",
                "AttributeDataType": "String",
                "Required": false,
                "Mutable": true,
                "StringAttributeConstraints": {
                    "MinLength": "1",
                    "MaxLength": "50"
                }
            },
            {
                "Name": "bitcoin_address",
                "AttributeDataType": "String",
                "Required": false,
                "Mutable": true,
                "StringAttributeConstraints": {
                    "MinLength": "26",
                    "MaxLength": "62"
                }
            }
        ],
        "AccountRecoverySetting": {
            "RecoveryMechanisms": [
                {
                    "Name": "verified_email",
                    "Priority": 1
                },
                {
                    "Name": "verified_phone_number", 
                    "Priority": 2
                }
            ]
        },
        "AdminCreateUserConfig": {
            "AllowAdminCreateUserOnly": false,
            "InviteMessageTemplate": {
                "EmailMessage": "Welcome to Universal Stamps Protocol! Your username is {username} and temporary password is {####}. Please log in and change your password.",
                "EmailSubject": "Welcome to Universal Stamps Protocol",
                "SMSMessage": "Your Universal Stamps Protocol username is {username} and temporary password is {####}"
            }
        },
        "VerificationMessageTemplate": {
            "DefaultEmailOption": "CONFIRM_WITH_LINK",
            "EmailMessageByLink": "Welcome to Universal Stamps Protocol! Please click the link below to verify your email address: {##Click Here##}",
            "EmailSubjectByLink": "Universal Stamps Protocol - Verify your email"
        },
        "DeviceConfiguration": {
            "ChallengeRequiredOnNewDevice": true,
            "DeviceOnlyRememberedOnUserPrompt": false
        },
        "UserPoolAddOns": {
            "AdvancedSecurityMode": "'$ADVANCED_SECURITY'"
        },
        "UserPoolTags": {
            "Name": "'$USER_POOL_NAME'",
            "Environment": "'$ENVIRONMENT'",
            "Project": "Universal Stamps Protocol",
            "Component": "Authentication",
            "ManagedBy": "AWS-CLI"
        }
    }'
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create User Pool: $USER_POOL_NAME"
        USER_POOL_ID="us-east-1_EXAMPLE123"
        return
    fi
    
    local response=$(aws cognito-idp create-user-pool \
        --cli-input-json "$user_pool_config" \
        --region "$AWS_REGION")
    
    USER_POOL_ID=$(echo "$response" | jq -r '.UserPool.Id')
    
    log_success "User Pool created: $USER_POOL_ID"
}

# Create User Pool Clients
create_user_pool_clients() {
    log_info "Creating User Pool Clients..."
    
    # Web Client Configuration
    local web_client_config='{
        "UserPoolId": "'$USER_POOL_ID'",
        "ClientName": "'$WEB_CLIENT_NAME'",
        "GenerateSecret": false,
        "PreventUserExistenceErrors": "ENABLED",
        "EnableTokenRevocation": true,
        "EnablePropagateAdditionalUserContextData": false,
        "IdTokenValidity": 60,
        "AccessTokenValidity": 60,
        "RefreshTokenValidity": 30,
        "TokenValidityUnits": {
            "IdToken": "minutes",
            "AccessToken": "minutes",
            "RefreshToken": "days"
        },
        "AllowedOAuthFlows": ["code", "implicit"],
        "AllowedOAuthFlowsUserPoolClient": true,
        "AllowedOAuthScopes": ["email", "openid", "profile", "aws.cognito.signin.user.admin"],
        "CallbackURLs": ["'$CALLBACK_URLS'"],
        "LogoutURLs": ["'$LOGOUT_URLS'"],
        "SupportedIdentityProviders": ["COGNITO"],
        "ExplicitAuthFlows": [
            "ALLOW_ADMIN_USER_PASSWORD_AUTH",
            "ALLOW_CUSTOM_AUTH",
            "ALLOW_USER_PASSWORD_AUTH",
            "ALLOW_USER_SRP_AUTH",
            "ALLOW_REFRESH_TOKEN_AUTH"
        ],
        "ReadAttributes": [
            "email",
            "email_verified",
            "family_name", 
            "given_name",
            "custom:role",
            "custom:plan",
            "custom:bitcoin_address"
        ],
        "WriteAttributes": [
            "email",
            "family_name",
            "given_name", 
            "custom:plan",
            "custom:bitcoin_address"
        ]
    }'
    
    # API Client Configuration
    local api_client_config='{
        "UserPoolId": "'$USER_POOL_ID'",
        "ClientName": "'$API_CLIENT_NAME'",
        "GenerateSecret": true,
        "PreventUserExistenceErrors": "ENABLED",
        "EnableTokenRevocation": true,
        "IdTokenValidity": 60,
        "AccessTokenValidity": 60,
        "RefreshTokenValidity": 30,
        "TokenValidityUnits": {
            "IdToken": "minutes",
            "AccessToken": "minutes",
            "RefreshToken": "days"
        },
        "AllowedOAuthFlows": ["client_credentials"],
        "AllowedOAuthFlowsUserPoolClient": true,
        "AllowedOAuthScopes": ["aws.cognito.signin.user.admin"],
        "ExplicitAuthFlows": [
            "ALLOW_ADMIN_USER_PASSWORD_AUTH",
            "ALLOW_REFRESH_TOKEN_AUTH"
        ]
    }'
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create web client: $WEB_CLIENT_NAME"
        log_info "[DRY RUN] Would create API client: $API_CLIENT_NAME"
        WEB_CLIENT_ID="EXAMPLE123456789"
        API_CLIENT_ID="EXAMPLE987654321"
        return
    fi
    
    # Create web client
    local web_response=$(aws cognito-idp create-user-pool-client \
        --cli-input-json "$web_client_config" \
        --region "$AWS_REGION")
    
    WEB_CLIENT_ID=$(echo "$web_response" | jq -r '.UserPoolClient.ClientId')
    
    # Create API client
    local api_response=$(aws cognito-idp create-user-pool-client \
        --cli-input-json "$api_client_config" \
        --region "$AWS_REGION")
    
    API_CLIENT_ID=$(echo "$api_response" | jq -r '.UserPoolClient.ClientId')
    API_CLIENT_SECRET=$(echo "$api_response" | jq -r '.UserPoolClient.ClientSecret')
    
    log_success "Web Client created: $WEB_CLIENT_ID"
    log_success "API Client created: $API_CLIENT_ID"
}

# Create User Pool Domain
create_user_pool_domain() {
    log_info "Creating User Pool Domain..."
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create domain: $DOMAIN_PREFIX"
        return
    fi
    
    aws cognito-idp create-user-pool-domain \
        --user-pool-id "$USER_POOL_ID" \
        --domain "$DOMAIN_PREFIX" \
        --region "$AWS_REGION"
    
    log_success "Domain created: $DOMAIN_PREFIX"
}

# Create Identity Pool (optional)
create_identity_pool() {
    log_info "Creating Identity Pool..."
    
    local identity_pool_name="${PROJECT_NAME}_${ENVIRONMENT}_identity_pool"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create identity pool: $identity_pool_name"
        IDENTITY_POOL_ID="us-east-1:12345678-1234-1234-1234-123456789012"
        return
    fi
    
    local response=$(aws cognito-identity create-identity-pool \
        --identity-pool-name "$identity_pool_name" \
        --allow-unauthenticated-identities false \
        --allow-classic-flow false \
        --cognito-identity-providers "ProviderName=cognito-idp.$AWS_REGION.amazonaws.com/$USER_POOL_ID,ClientId=$WEB_CLIENT_ID,ServerSideTokenCheck=false" \
        --region "$AWS_REGION")
    
    IDENTITY_POOL_ID=$(echo "$response" | jq -r '.IdentityPoolId')
    
    log_success "Identity Pool created: $IDENTITY_POOL_ID"
}

# Generate output configuration
generate_output() {
    log_info "Generating configuration files..."
    
    # Create .env.cognito file
    local env_file="$PROJECT_ROOT/.env.cognito"
    cat > "$env_file" << EOF
# AWS Cognito Configuration for Universal Stamps Protocol
# Environment: $ENVIRONMENT
# Generated: $(date)

COGNITO_USER_POOL_ID=$USER_POOL_ID
COGNITO_WEB_CLIENT_ID=$WEB_CLIENT_ID
COGNITO_API_CLIENT_ID=$API_CLIENT_ID
COGNITO_REGION=$AWS_REGION
COGNITO_DOMAIN=$DOMAIN_PREFIX
COGNITO_HOSTED_UI_URL=https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com
COGNITO_LOGIN_URL=https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com/login
COGNITO_LOGOUT_URL=https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com/logout
COGNITO_SIGNUP_URL=https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com/signup

# Identity Pool (if created)
COGNITO_IDENTITY_POOL_ID=${IDENTITY_POOL_ID:-}

# Environment specific
ENVIRONMENT=$ENVIRONMENT
PROJECT_NAME=$PROJECT_NAME
EOF

    # Create JSON configuration
    local json_config="{
        \"userPoolId\": \"$USER_POOL_ID\",
        \"webClientId\": \"$WEB_CLIENT_ID\",
        \"apiClientId\": \"$API_CLIENT_ID\",
        \"region\": \"$AWS_REGION\",
        \"domain\": \"$DOMAIN_PREFIX\",
        \"hostedUIURL\": \"https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com\",
        \"loginURL\": \"https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com/login\",
        \"logoutURL\": \"https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com/logout\",
        \"signupURL\": \"https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com/signup\",
        \"identityPoolId\": \"${IDENTITY_POOL_ID:-}\",
        \"environment\": \"$ENVIRONMENT\",
        \"projectName\": \"$PROJECT_NAME\"
    }"
    
    echo "$json_config" | jq . > "$PROJECT_ROOT/cognito-config.json"
    
    log_success "Configuration files generated:"
    log_info "- Environment file: $env_file"
    log_info "- JSON config: $PROJECT_ROOT/cognito-config.json"
}

# Test the setup
test_setup() {
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would run setup tests"
        return
    fi
    
    log_info "Testing Cognito setup..."
    
    # Test user pool existence
    aws cognito-idp describe-user-pool \
        --user-pool-id "$USER_POOL_ID" \
        --region "$AWS_REGION" > /dev/null
    
    log_success "Cognito setup test passed"
}

# Cleanup function
cleanup() {
    if [[ "$DRY_RUN" == true ]]; then
        return
    fi
    
    log_info "Cleanup completed"
}

# Main deployment function
deploy_cli() {
    log_info "Deploying Cognito using AWS CLI..."
    
    create_sms_role
    create_user_pool
    create_user_pool_clients
    create_user_pool_domain
    create_identity_pool
    generate_output
    test_setup
    
    log_success "Cognito deployment completed successfully!"
}

# Deploy using Terraform
deploy_terraform() {
    log_info "Deploying Cognito using Terraform..."
    
    local terraform_dir="$PROJECT_ROOT/infrastructure/terraform"
    
    if [[ ! -f "$terraform_dir/cognito.tf" ]]; then
        log_error "Terraform configuration not found: $terraform_dir/cognito.tf"
        exit 1
    fi
    
    cd "$terraform_dir"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would run terraform plan"
        return
    fi
    
    terraform init
    terraform plan -var="environment=$ENVIRONMENT" -var="aws_region=$AWS_REGION" -var="project_name=$PROJECT_NAME"
    terraform apply -auto-approve -var="environment=$ENVIRONMENT" -var="aws_region=$AWS_REGION" -var="project_name=$PROJECT_NAME"
    
    log_success "Terraform deployment completed successfully!"
}

# Deploy using CloudFormation
deploy_cloudformation() {
    log_info "Deploying Cognito using CloudFormation..."
    
    local cfn_template="$PROJECT_ROOT/infrastructure/cloudformation/cognito.yaml"
    local stack_name="$PROJECT_NAME-$ENVIRONMENT-cognito"
    
    if [[ ! -f "$cfn_template" ]]; then
        log_error "CloudFormation template not found: $cfn_template"
        exit 1
    fi
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would deploy CloudFormation stack: $stack_name"
        return
    fi
    
    aws cloudformation deploy \
        --template-file "$cfn_template" \
        --stack-name "$stack_name" \
        --parameter-overrides \
            ProjectName="$PROJECT_NAME" \
            Environment="$ENVIRONMENT" \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION"
    
    log_success "CloudFormation deployment completed successfully!"
}

# Main execution
main() {
    log_info "Universal Stamps Protocol - AWS Cognito Setup"
    log_info "Environment: $ENVIRONMENT"
    log_info "Region: $AWS_REGION"
    log_info "Method: $DEPLOYMENT_METHOD"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_warning "DRY RUN MODE - No resources will be created"
    fi
    
    validate_inputs
    check_prerequisites
    generate_config
    
    case $DEPLOYMENT_METHOD in
        cli)
            deploy_cli
            ;;
        terraform)
            deploy_terraform
            ;;
        cloudformation)
            deploy_cloudformation
            ;;
    esac
    
    cleanup
    
    log_success "Cognito setup completed successfully!"
    
    if [[ "$DEPLOYMENT_METHOD" == "cli" && "$DRY_RUN" == false ]]; then
        echo
        echo "=== Cognito Configuration ==="
        echo "User Pool ID: $USER_POOL_ID"
        echo "Web Client ID: $WEB_CLIENT_ID"
        echo "API Client ID: $API_CLIENT_ID"
        echo "Domain: $DOMAIN_PREFIX"
        echo "Hosted UI URL: https://$DOMAIN_PREFIX.auth.$AWS_REGION.amazoncognito.com"
        echo "============================="
    fi
}

# Handle script interruption
trap cleanup EXIT

# Parse arguments and run main function
parse_arguments "$@"
main