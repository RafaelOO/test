# GitHub Actions OIDC Setup Complete! 🎉

## ✅ What I've Set Up

I've successfully configured AWS to trust GitHub Actions from your repository using OpenID Connect (OIDC). This is the most secure way to authenticate - no long-lived credentials needed!

### Resources Created:
1. **OIDC Identity Provider**: `token.actions.githubusercontent.com`
2. **IAM Role**: `GitHubActions-USP-Deploy`
3. **Trust Policy**: Allows only `RafaelOO/universal-stamps-protocol` repository
4. **Permissions**: Full deployment capabilities for USP infrastructure

## 📝 GitHub Secrets to Add

Go to your repository → Settings → Secrets and variables → Actions → New repository secret

Add these two secrets:

| Secret Name | Value |
|------------|-------|
| **AWS_ROLE_ARN** | `arn:aws:iam::938441587313:role/GitHubActions-USP-Deploy` |
| **AWS_REGION** | `us-east-1` |

⚠️ **Important**: Do NOT add `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` - OIDC doesn't need them!

## 🔐 Snyk Token (Optional but Recommended)

For security scanning in the CI pipeline:

1. Sign up for free at https://snyk.io
2. Go to Account Settings → General
3. Copy your API token
4. Add to GitHub Secrets as `SNYK_TOKEN`

Alternatively, you can disable Snyk in the workflows if you prefer.

## 🚀 How to Use in GitHub Actions

Your workflows need to request permission to get ID tokens:

```yaml
permissions:
  id-token: write   # Required for OIDC
  contents: read    # Required for checkout

steps:
  - name: Configure AWS credentials
    uses: aws-actions/configure-aws-credentials@v4
    with:
      role-to-assume: arn:aws:iam::938441587313:role/GitHubActions-USP-Deploy
      aws-region: us-east-1
```

## 🔄 Reusable Setup Script

I've created `setup-github-oidc.sh` that can recreate this setup in any AWS account:

```bash
# For default repo (RafaelOO/universal-stamps-protocol)
./setup-github-oidc.sh

# For different repo
./setup-github-oidc.sh YourOrg YourRepo
```

## 🛡️ Security Benefits

✅ **No long-lived credentials** - Uses temporary tokens that expire
✅ **Repository-scoped** - Only your repo can assume this role
✅ **Audit trail** - Every action is logged with session details
✅ **Principle of least privilege** - Role has only necessary permissions
✅ **No secret rotation needed** - OIDC handles everything

## 📊 What This Enables

With this setup, your GitHub Actions can:
- Deploy Cognito User Pools and SAML configuration
- Manage Lambda functions for authentication
- Create and update infrastructure with Terraform/CDK
- Push Docker images to ECR
- Manage secrets in AWS Secrets Manager
- Full CI/CD pipeline automation

## 🔍 Verification

After adding the secrets, your next push will trigger the workflows. They should now pass the AWS authentication steps!

To manually verify the setup:
```bash
aws iam get-role --role-name GitHubActions-USP-Deploy
```

## 📚 Files Created

1. **setup-github-oidc.sh** - Reusable setup script
2. **github-actions-oidc-example.yml** - Example workflow
3. **GITHUB-SECRETS-SETUP.md** - This documentation

---

*Setup completed on: 2025-08-13*
*AWS Account: 938441587313*
*Repository: RafaelOO/universal-stamps-protocol*