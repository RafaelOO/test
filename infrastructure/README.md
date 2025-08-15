# Universal Stamps Protocol - AWS Infrastructure Documentation

## 🏗️ Architecture Overview

The Universal Stamps Protocol is deployed on AWS using a containerized microservices architecture with enterprise-grade security and monitoring.

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          AWS Cloud Infrastructure                        │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌──────────────────┐    ┌─────────────────────┐     │
│  │   Route53   │    │   CloudFront     │    │      AWS WAF        │     │
│  │    (DNS)    │◄──►│     (CDN)        │◄──►│   (Firewall)        │     │
│  └─────────────┘    └──────────────────┘    └─────────────────────┘     │
│                              │                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                Application Load Balancer                        │    │
│  │                      (SSL Termination)                          │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                              │                                          │
│  ┌─────────────────┐    ┌─────────────────┐                            │
│  │  ECS Fargate    │    │  ECS Fargate    │                            │
│  │  Frontend       │    │  API Backend    │                            │
│  │  (React App)    │    │  (Node.js)      │                            │
│  └─────────────────┘    └─────────────────┘                            │
│                              │                                          │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐     │
│  │  RDS PostgreSQL │    │ ElastiCache     │    │  Secrets        │     │
│  │  (Database)     │    │ Redis (Cache)   │    │  Manager        │     │
│  └─────────────────┘    └─────────────────┘    └─────────────────┘     │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    Monitoring & Logging                         │    │
│  │  CloudWatch | X-Ray | CloudTrail | Config | GuardDuty          │    │
│  └─────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘
```

## 🔐 Security Architecture

### Multi-Layer Security Approach

1. **Network Security**
   - VPC with private subnets for application components
   - Public subnets only for load balancers
   - NACLs and Security Groups with least privilege
   - NAT Gateways for outbound internet access

2. **Application Security**
   - AWS WAF with custom rules and managed rule sets
   - Rate limiting and DDoS protection
   - SSL/TLS encryption everywhere (TLS 1.3)
   - Container security scanning with Trivy

3. **Data Security**
   - Encryption at rest (RDS, ElastiCache, S3)
   - Encryption in transit (all communications)
   - Secrets management with AWS Secrets Manager
   - IAM roles with least privilege principle

4. **Runtime Security**
   - Container runtime security
   - Read-only file systems where possible
   - Non-root container users
   - Security scanning in CI/CD pipeline

## 📦 Container Architecture

### Docker Images

1. **Frontend Container**
   - Base: `node:18-alpine` → `nginx:alpine`
   - Multi-stage build for optimized size
   - Static React application served by Nginx
   - Security: Non-root user, read-only filesystem

2. **API Container**
   - Base: `node:18-alpine`
   - Multi-stage build with development dependencies removed
   - Express.js API with TypeScript
   - Security: Non-root user, minimal attack surface

### Container Security Features

- **Distroless approach**: Minimal base images
- **Security scanning**: Automated vulnerability detection
- **Least privilege**: Containers run as non-root users
- **Read-only filesystems**: Prevents runtime modifications
- **Resource limits**: CPU and memory constraints

## 🏭 Infrastructure as Code

### Terraform Structure

```
infrastructure/terraform/
├── main.tf           # Core AWS resources (VPC, ALB, ECR)
├── ecs.tf           # ECS cluster, services, task definitions
├── variables.tf     # Input variables and configuration
├── outputs.tf       # Output values for other modules
└── environments/
    ├── staging/
    └── production/
```

### Key Terraform Features

- **Remote state**: S3 backend with state locking
- **Environment separation**: Separate state files per environment
- **Security compliance**: All resources encrypted by default
- **Cost optimization**: Right-sized instances, lifecycle policies

## 🚀 Deployment Process

### CI/CD Pipeline (GitHub Actions)

1. **Security Scanning**
   - Code vulnerability scanning (ESLint, Snyk)
   - Container image scanning (Trivy)
   - Infrastructure scanning (tfsec)
   - Dependency auditing

2. **Testing**
   - Unit tests with coverage reporting
   - Integration tests
   - End-to-end tests in staging
   - Performance testing

3. **Build & Push**
   - Multi-stage Docker builds
   - Image tagging with git SHA and timestamp
   - Push to Amazon ECR
   - Image vulnerability scanning

4. **Deploy**
   - Infrastructure provisioning/updates
   - Blue-green deployment for zero downtime
   - Health checks and rollback on failure
   - Monitoring and alerting setup

### Deployment Commands

```bash
# Development Environment
docker-compose up -d

# Staging Deployment
./infrastructure/scripts/deploy.sh staging

# Production Deployment
./infrastructure/scripts/deploy.sh production

# Infrastructure Updates
cd infrastructure/terraform
terraform plan -var-file="environments/production/terraform.tfvars"
terraform apply
```

## 📊 Monitoring & Observability

### CloudWatch Dashboards

1. **Application Metrics**
   - Request rates, response times, error rates
   - Container CPU/Memory utilization
   - Database performance metrics

2. **Infrastructure Metrics**
   - Load balancer health
   - Network throughput
   - Storage utilization

3. **Security Metrics**
   - WAF blocked requests
   - Failed authentication attempts
   - Unusual access patterns

### Alerting Strategy

- **Critical alerts**: Page on-call engineer
- **Warning alerts**: Slack notifications
- **Info alerts**: Email summaries

### Log Management

- **Application logs**: Structured JSON logging
- **Access logs**: Load balancer and WAF logs
- **Security logs**: CloudTrail, GuardDuty findings
- **Retention**: 30 days for production, 7 days for staging

## 💰 Cost Optimization

### AWS Cost Management

1. **Right-sizing**
   - t3.micro for development
   - t3.small for staging
   - Auto-scaling based on demand

2. **Reserved Instances**
   - RDS Reserved Instances for production
   - Savings Plans for consistent workloads

3. **Lifecycle Policies**
   - ECR image cleanup (keep last 10 production images)
   - S3 intelligent tiering
   - CloudWatch log retention policies

### Estimated Monthly Costs

| Environment | Compute | Database | Storage | Networking | Total |
|-------------|---------|----------|---------|------------|-------|
| Development | $30 | $20 | $10 | $5 | $65 |
| Staging | $100 | $50 | $25 | $15 | $190 |
| Production | $300 | $150 | $75 | $50 | $575 |

*Costs are estimates and may vary based on usage patterns*

## 🔧 Maintenance & Operations

### Regular Maintenance Tasks

1. **Weekly**
   - Review security alerts
   - Check resource utilization
   - Update dependencies

2. **Monthly**
   - Security patching
   - Cost review and optimization
   - Performance analysis

3. **Quarterly**
   - Disaster recovery testing
   - Security audit
   - Architecture review

### Backup Strategy

- **Database**: Automated daily backups with 30-day retention
- **Configuration**: Infrastructure as Code in Git
- **Application data**: S3 versioning and cross-region replication

### Disaster Recovery

- **RTO (Recovery Time Objective)**: 4 hours
- **RPO (Recovery Point Objective)**: 1 hour
- **Multi-AZ deployment**: Automatic failover
- **Cross-region backup**: Manual failover to alternate region

## 🚨 Incident Response

### Alerting Hierarchy

1. **P1 (Critical)**: Service down, security breach
2. **P2 (High)**: Performance degradation, partial outage
3. **P3 (Medium)**: Minor issues, warning thresholds
4. **P4 (Low)**: Informational, maintenance windows

### Runbooks

- **Service outage**: `docs/runbooks/service-outage.md`
- **Security incident**: `docs/runbooks/security-incident.md`
- **Performance issues**: `docs/runbooks/performance-troubleshooting.md`
- **Database issues**: `docs/runbooks/database-troubleshooting.md`

## 🔗 External Dependencies

### Bitcoin Network
- **Development**: Regtest (local)
- **Staging**: Testnet (public)
- **Production**: Testnet (public, moving to Mainnet)

### Third-party Services
- **Monitoring**: CloudWatch, Grafana
- **Error tracking**: Sentry (optional)
- **Analytics**: Google Analytics (optional)

## 🎯 Performance Targets

### Service Level Objectives (SLOs)

- **Availability**: 99.9% uptime (8.76 hours downtime/year)
- **Latency**: 95% of requests < 500ms
- **Throughput**: Support 1000 concurrent users
- **Error rate**: < 0.1% of requests

### Performance Metrics

- **Page load time**: < 2 seconds
- **API response time**: < 200ms (95th percentile)
- **Database query time**: < 100ms (average)
- **File upload time**: < 30 seconds (10MB file)

## 📚 Additional Documentation

- [Deployment Guide](docs/deployment-guide.md)
- [Security Guide](docs/security-guide.md)
- [Troubleshooting Guide](docs/troubleshooting-guide.md)
- [API Documentation](docs/api/README.md)
- [Architecture Decision Records](docs/architecture/README.md)

## 🤝 Contributing

Please read our [Contributing Guide](../CONTRIBUTING.md) for information on:
- Development setup
- Code standards
- Testing requirements
- Security requirements
- Deployment process

## 📞 Support

For infrastructure-related issues:
- **DevOps Team**: devops@universalstamps.com
- **On-call Engineer**: +1-XXX-XXX-XXXX
- **Slack Channel**: #infrastructure
- **Incident Management**: PagerDuty

---

*This documentation is maintained by the DevOps team and updated with each deployment.*