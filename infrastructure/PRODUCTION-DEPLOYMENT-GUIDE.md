# Universal Stamps Protocol - Production Deployment Guide

## Overview
This guide provides step-by-step instructions for deploying the Universal Stamps Protocol (USP) authentication system to AWS production environment.

## Prerequisites

### 1. AWS Account Setup
- [ ] Production AWS account with appropriate permissions
- [ ] AWS CLI configured with production credentials
- [ ] Terraform 1.0+ installed
- [ ] Docker installed for building images

### 2. Required AWS Services
- [ ] ECR repositories created for API and frontend images
- [ ] Route53 hosted zone for your domain
- [ ] ACM SSL certificate for your domain (validated)

### 3. OAuth Provider Setup
- [ ] Google OAuth application configured with production URLs
- [ ] GitHub OAuth application configured with production URLs

## Pre-Deployment Checklist

### Security Review
- [ ] All secrets stored in AWS Secrets Manager or environment variables
- [ ] IAM roles follow least privilege principle
- [ ] Security groups properly configured
- [ ] WAF rules reviewed and tested
- [ ] Backup strategy validated

### Infrastructure Review
- [ ] Multi-AZ configuration verified
- [ ] Auto-scaling policies reviewed
- [ ] CloudWatch alarms configured
- [ ] Cost estimates reviewed and approved

## Deployment Steps

### Step 1: Configure Environment Variables

Create a `.env.production` file with sensitive values:

```bash
# Database
export TF_VAR_db_password="<strong-password>"

# Redis
export TF_VAR_redis_auth_token="<generated-token>"

# JWT
export TF_VAR_jwt_secret="<generated-secret>"

# OAuth
export TF_VAR_google_oauth_client_id="<google-client-id>"
export TF_VAR_google_oauth_client_secret="<google-client-secret>"
export TF_VAR_github_oauth_client_id="<github-client-id>"
export TF_VAR_github_oauth_client_secret="<github-client-secret>"

# SSL Certificate
export TF_VAR_ssl_certificate_arn="arn:aws:acm:us-east-1:xxxx:certificate/xxxx"

# Bitcoin RPC (if using real node)
export TF_VAR_bitcoin_rpc_host="<bitcoin-node-host>"
export TF_VAR_bitcoin_rpc_password="<bitcoin-rpc-password>"
```

Load the environment variables:
```bash
source .env.production
```

### Step 2: Initialize Terraform

```bash
cd infrastructure/terraform

# Initialize Terraform with S3 backend
terraform init -backend-config="bucket=usp-terraform-state" \
               -backend-config="key=production/terraform.tfstate" \
               -backend-config="region=us-east-1"
```

### Step 3: Review Terraform Plan

```bash
# Create execution plan
terraform plan -var-file="terraform.tfvars.production" -out=production.tfplan

# Review the plan carefully
terraform show production.tfplan
```

### Step 4: Apply Infrastructure

```bash
# Apply the infrastructure changes
terraform apply production.tfplan

# Save outputs for reference
terraform output -json > production-outputs.json
```

### Step 5: Build and Push Docker Images

```bash
# Build API image
cd ../../packages/api
docker build -t usp-api:production .
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <ecr-registry>
docker tag usp-api:production <ecr-registry>/usp-api:production
docker push <ecr-registry>/usp-api:production

# Build Frontend image
cd ../frontend
docker build -t usp-frontend:production .
docker tag usp-frontend:production <ecr-registry>/usp-frontend:production
docker push <ecr-registry>/usp-frontend:production
```

### Step 6: Deploy ECS Services

```bash
# Update ECS services with new images
aws ecs update-service --cluster usp-production-cluster \
                      --service usp-production-api \
                      --force-new-deployment

aws ecs update-service --cluster usp-production-cluster \
                      --service usp-production-frontend \
                      --force-new-deployment
```

### Step 7: Configure DNS

Update your DNS records to point to the CloudFront distribution:

```bash
# Get CloudFront distribution domain
terraform output cloudfront_domain_name

# Create/update Route53 records
# app.universalstamps.com -> CloudFront distribution
# api.universalstamps.com -> CloudFront distribution
```

### Step 8: Run Database Migrations

```bash
# Connect to ECS task and run migrations
aws ecs execute-command --cluster usp-production-cluster \
                       --task <task-arn> \
                       --container api \
                       --interactive \
                       --command "npm run migrate:production"
```

## Post-Deployment Verification

### Health Checks

1. **Application Health**
   ```bash
   curl https://api.universalstamps.com/health
   ```

2. **Database Connectivity**
   ```bash
   aws rds describe-db-instances --db-instance-identifier usp-production-db
   ```

3. **Redis Connectivity**
   ```bash
   aws elasticache describe-replication-groups --replication-group-id usp-production-redis
   ```

### Monitoring Setup

1. **CloudWatch Dashboard**
   - Navigate to CloudWatch console
   - Open "usp-production-overview" dashboard
   - Verify all metrics are reporting

2. **Alarms**
   - Check all CloudWatch alarms are in OK state
   - Test alarm notifications

3. **Logs**
   - Verify application logs in CloudWatch Logs
   - Check for any errors or warnings

### Security Validation

1. **WAF Testing**
   ```bash
   # Test rate limiting
   for i in {1..100}; do curl https://api.universalstamps.com/test; done
   ```

2. **OAuth Flow Testing**
   - Test Google OAuth login
   - Test GitHub OAuth login
   - Verify user creation in Cognito

## Rollback Procedure

If issues are encountered, follow these rollback steps:

### Quick Rollback (Application Only)

```bash
# Rollback to previous ECS task definition
aws ecs update-service --cluster usp-production-cluster \
                      --service usp-production-api \
                      --task-definition usp-production-api:<previous-revision>
```

### Full Infrastructure Rollback

```bash
# Restore from previous Terraform state
terraform plan -destroy -var-file="terraform.tfvars.production"
terraform apply -destroy -var-file="terraform.tfvars.production"

# Then reapply previous configuration
git checkout <previous-commit>
terraform apply -var-file="terraform.tfvars.production"
```

## Disaster Recovery

### Backup Restoration

1. **Database Restoration**
   ```bash
   aws rds restore-db-instance-from-db-snapshot \
     --db-instance-identifier usp-production-db-restored \
     --db-snapshot-identifier <snapshot-id>
   ```

2. **Redis Cache**
   - Redis cache can be rebuilt from database
   - No critical data stored in cache

### Regional Failover

If primary region fails:

1. Promote read replica in secondary region
2. Update DNS to point to secondary region
3. Deploy application stack in secondary region

## Maintenance Windows

- **Database**: Sundays 04:00-05:00 UTC
- **Redis**: Sundays 05:00-07:00 UTC
- **Application Updates**: Tuesdays/Thursdays 02:00-04:00 UTC

## Support Contacts

- **Infrastructure Team**: infrastructure@universalstamps.com
- **Security Team**: security@universalstamps.com
- **On-Call**: +1-XXX-XXX-XXXX
- **AWS Support**: Premium support case

## Cost Monitoring

Monitor costs daily:
```bash
aws ce get-cost-and-usage \
  --time-period Start=2024-01-01,End=2024-01-31 \
  --granularity DAILY \
  --metrics "UnblendedCost" \
  --group-by Type=DIMENSION,Key=SERVICE
```

Set up billing alarms:
- Alert at 80% of monthly budget
- Alert at 100% of monthly budget
- Alert for unusual spending patterns

## Compliance and Auditing

### Regular Audits

- [ ] Weekly security scan with AWS Inspector
- [ ] Monthly cost optimization review
- [ ] Quarterly disaster recovery drill
- [ ] Annual security audit

### Compliance Checks

- [ ] GDPR compliance for EU users
- [ ] SOC 2 requirements
- [ ] PCI DSS (if handling payments)

## Appendix

### Useful Commands

```bash
# View ECS service logs
aws logs tail /ecs/usp-production --follow

# Check RDS performance insights
aws pi get-resource-metrics --service-type RDS \
  --identifier <resource-id> \
  --metric-queries file://metrics.json

# Monitor active connections
aws cloudwatch get-metric-statistics \
  --namespace AWS/RDS \
  --metric-name DatabaseConnections \
  --dimensions Name=DBInstanceIdentifier,Value=usp-production-db \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-01T23:59:59Z \
  --period 3600 \
  --statistics Average
```

### Troubleshooting Guide

| Issue | Solution |
|-------|----------|
| High API latency | Check ECS task CPU/memory, scale if needed |
| Database connection errors | Check security groups, verify credentials |
| OAuth login failures | Verify callback URLs in provider config |
| Redis connection timeout | Check ElastiCache security group rules |
| CloudFront 504 errors | Check ALB target health, ECS task status |

---

**Last Updated**: January 2025
**Version**: 1.0.0
**Maintained By**: DevOps Team