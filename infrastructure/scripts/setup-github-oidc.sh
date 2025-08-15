#!/bin/bash

# GitHub Actions OIDC Setup Script for Universal Stamps Protocol
# This script sets up AWS IAM OIDC provider and role for secure GitHub Actions deployment
# Usage: ./setup-github-oidc.sh [github-org] [github-repo]

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
GITHUB_ORG="${1:-RafaelOO}"
GITHUB_REPO="${2:-universal-stamps-protocol}"
ROLE_NAME="GitHubActions-USP-Deploy"
AWS_REGION="${AWS_REGION:-us-east-1}"

echo -e "${GREEN}=== GitHub Actions OIDC Setup for AWS ===${NC}"
echo "Repository: ${GITHUB_ORG}/${GITHUB_REPO}"
echo "Role Name: ${ROLE_NAME}"
echo "Region: ${AWS_REGION}"
echo ""

# Get AWS Account ID
echo -e "${YELLOW}Getting AWS Account ID...${NC}"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
if [ -z "$ACCOUNT_ID" ]; then
    echo -e "${RED}Error: Could not retrieve AWS Account ID. Please configure AWS CLI.${NC}"
    exit 1
fi
echo -e "${GREEN}Account ID: ${ACCOUNT_ID}${NC}"

# Check if OIDC provider already exists
echo -e "${YELLOW}Checking for existing OIDC provider...${NC}"
OIDC_PROVIDER_ARN="arn:aws:iam::${ACCOUNT_ID}:oidc-provider/token.actions.githubusercontent.com"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_PROVIDER_ARN" &>/dev/null; then
    echo -e "${GREEN}OIDC provider already exists${NC}"
else
    echo -e "${YELLOW}Creating GitHub OIDC provider...${NC}"
    aws iam create-open-id-connect-provider \
        --url https://token.actions.githubusercontent.com \
        --client-id-list sts.amazonaws.com \
        --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1 \
        --region ${AWS_REGION}
    echo -e "${GREEN}OIDC provider created successfully${NC}"
fi

# Create trust policy
echo -e "${YELLOW}Creating trust policy...${NC}"
TRUST_POLICY=$(cat <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::${ACCOUNT_ID}:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:${GITHUB_ORG}/${GITHUB_REPO}:*"
        }
      }
    }
  ]
}
EOF
)

# Save trust policy to temp file
TEMP_TRUST_FILE="/tmp/github-actions-trust-policy-$$.json"
echo "$TRUST_POLICY" > "$TEMP_TRUST_FILE"

# Check if role already exists
echo -e "${YELLOW}Checking for existing role...${NC}"
if aws iam get-role --role-name ${ROLE_NAME} &>/dev/null; then
    echo -e "${YELLOW}Role already exists. Updating trust policy...${NC}"
    aws iam update-assume-role-policy \
        --role-name ${ROLE_NAME} \
        --policy-document file://"$TEMP_TRUST_FILE" \
        --region ${AWS_REGION}
else
    echo -e "${YELLOW}Creating IAM role...${NC}"
    aws iam create-role \
        --role-name ${ROLE_NAME} \
        --assume-role-policy-document file://"$TEMP_TRUST_FILE" \
        --description "Role for GitHub Actions to deploy Universal Stamps Protocol" \
        --region ${AWS_REGION}
    echo -e "${GREEN}Role created successfully${NC}"
fi

# Attach AWS managed policies
echo -e "${YELLOW}Attaching AWS managed policies...${NC}"

MANAGED_POLICIES=(
    "arn:aws:iam::aws:policy/AWSCloudFormationFullAccess"
    "arn:aws:iam::aws:policy/AmazonCognitoPowerUser"
)

for policy in "${MANAGED_POLICIES[@]}"; do
    echo "  Attaching: $(basename $policy)"
    aws iam attach-role-policy \
        --role-name ${ROLE_NAME} \
        --policy-arn "$policy" \
        --region ${AWS_REGION} 2>/dev/null || true
done

# Create custom policy for USP
echo -e "${YELLOW}Creating custom USP deployment policy...${NC}"
CUSTOM_POLICY=$(cat <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "LambdaPermissions",
      "Effect": "Allow",
      "Action": [
        "lambda:*"
      ],
      "Resource": "arn:aws:lambda:*:*:function:usp-*"
    },
    {
      "Sid": "IAMPermissions",
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:AttachRolePolicy",
        "iam:PutRolePolicy",
        "iam:PassRole",
        "iam:GetRole",
        "iam:GetRolePolicy",
        "iam:DeleteRole",
        "iam:DeleteRolePolicy",
        "iam:DetachRolePolicy",
        "iam:TagRole",
        "iam:UntagRole",
        "iam:ListRolePolicies",
        "iam:ListAttachedRolePolicies"
      ],
      "Resource": [
        "arn:aws:iam::*:role/usp-*",
        "arn:aws:iam::*:role/GitHubActions-*"
      ]
    },
    {
      "Sid": "S3Permissions",
      "Effect": "Allow",
      "Action": [
        "s3:*"
      ],
      "Resource": [
        "arn:aws:s3:::usp-*",
        "arn:aws:s3:::usp-*/*"
      ]
    },
    {
      "Sid": "ElastiCachePermissions",
      "Effect": "Allow",
      "Action": [
        "elasticache:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "EC2Permissions",
      "Effect": "Allow",
      "Action": [
        "ec2:Describe*",
        "ec2:CreateSecurityGroup",
        "ec2:DeleteSecurityGroup",
        "ec2:AuthorizeSecurityGroupIngress",
        "ec2:AuthorizeSecurityGroupEgress",
        "ec2:RevokeSecurityGroupIngress",
        "ec2:RevokeSecurityGroupEgress",
        "ec2:CreateTags",
        "ec2:CreateVpc",
        "ec2:DeleteVpc",
        "ec2:CreateSubnet",
        "ec2:DeleteSubnet",
        "ec2:CreateInternetGateway",
        "ec2:DeleteInternetGateway",
        "ec2:AttachInternetGateway",
        "ec2:DetachInternetGateway",
        "ec2:CreateRoute",
        "ec2:DeleteRoute",
        "ec2:CreateRouteTable",
        "ec2:DeleteRouteTable",
        "ec2:AssociateRouteTable",
        "ec2:DisassociateRouteTable"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ECSPermissions",
      "Effect": "Allow",
      "Action": [
        "ecs:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ECRPermissions",
      "Effect": "Allow",
      "Action": [
        "ecr:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "KMSPermissions",
      "Effect": "Allow",
      "Action": [
        "kms:CreateKey",
        "kms:DescribeKey",
        "kms:CreateAlias",
        "kms:DeleteAlias",
        "kms:Encrypt",
        "kms:Decrypt",
        "kms:ListAliases",
        "kms:TagResource",
        "kms:UntagResource"
      ],
      "Resource": "*"
    },
    {
      "Sid": "SNSPermissions",
      "Effect": "Allow",
      "Action": [
        "sns:*"
      ],
      "Resource": "arn:aws:sns:*:*:usp-*"
    },
    {
      "Sid": "ELBPermissions",
      "Effect": "Allow",
      "Action": [
        "elasticloadbalancing:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "CloudWatchPermissions",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams"
      ],
      "Resource": "arn:aws:logs:*:*:*"
    },
    {
      "Sid": "SecretsManagerPermissions",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:CreateSecret",
        "secretsmanager:GetSecretValue",
        "secretsmanager:UpdateSecret",
        "secretsmanager:DeleteSecret",
        "secretsmanager:TagResource"
      ],
      "Resource": "arn:aws:secretsmanager:*:*:secret:usp-*"
    },
    {
      "Sid": "CDKPermissions",
      "Effect": "Allow",
      "Action": [
        "ssm:GetParameter",
        "ssm:PutParameter",
        "ssm:DeleteParameter"
      ],
      "Resource": "arn:aws:ssm:*:*:parameter/cdk-bootstrap/*"
    }
  ]
}
EOF
)

# Save custom policy to temp file
TEMP_POLICY_FILE="/tmp/usp-deployment-policy-$$.json"
echo "$CUSTOM_POLICY" > "$TEMP_POLICY_FILE"

# Apply custom policy
aws iam put-role-policy \
    --role-name ${ROLE_NAME} \
    --policy-name USP-Deployment \
    --policy-document file://"$TEMP_POLICY_FILE" \
    --region ${AWS_REGION}

echo -e "${GREEN}Custom policy attached successfully${NC}"

# Clean up temp files
rm -f "$TEMP_TRUST_FILE" "$TEMP_POLICY_FILE"

# Get the role ARN
ROLE_ARN="arn:aws:iam::${ACCOUNT_ID}:role/${ROLE_NAME}"

# Create GitHub Actions workflow example
echo -e "${YELLOW}Creating example GitHub Actions workflow...${NC}"
WORKFLOW_FILE="github-actions-oidc-example.yml"
cat > "$WORKFLOW_FILE" <<EOF
# Example GitHub Actions workflow using OIDC authentication
# Copy this to .github/workflows/deploy.yml in your repository

name: Deploy with OIDC

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

permissions:
  id-token: write   # This is required for requesting the JWT
  contents: read    # This is required for actions/checkout

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${ROLE_ARN}
          aws-region: ${AWS_REGION}
          role-session-name: GitHubActions

      - name: Verify AWS connection
        run: |
          aws sts get-caller-identity
          aws s3 ls

      # Add your deployment steps here
      - name: Deploy infrastructure
        run: |
          cd infrastructure/terraform
          terraform init
          terraform plan
          # terraform apply -auto-approve
EOF

echo -e "${GREEN}Example workflow saved to: ${WORKFLOW_FILE}${NC}"

# Output summary
echo ""
echo -e "${GREEN}=== Setup Complete ===${NC}"
echo ""
echo "GitHub Secrets to add (Settings → Secrets and variables → Actions):"
echo ""
echo -e "${YELLOW}AWS_ROLE_ARN${NC}=${ROLE_ARN}"
echo -e "${YELLOW}AWS_REGION${NC}=${AWS_REGION}"
echo ""
echo "Note: Do NOT add AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY when using OIDC!"
echo ""
echo "The role is configured to allow access from:"
echo "  Repository: ${GITHUB_ORG}/${GITHUB_REPO}"
echo "  Any branch/tag/PR in this repository"
echo ""
echo -e "${GREEN}Next steps:${NC}"
echo "1. Add the secrets above to your GitHub repository"
echo "2. Copy the example workflow to .github/workflows/"
echo "3. Push changes and watch the secure deployment!"
echo ""
echo "For Snyk token (optional):"
echo "1. Sign up at https://snyk.io"
echo "2. Get token from Account Settings"
echo "3. Add SNYK_TOKEN to GitHub Secrets"