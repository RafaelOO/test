# Universal Stamps Protocol - AWS Architecture

## High-Level Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                   Internet                                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            CloudFront Distribution                           │
│                         (CDN with WAF Protection)                           │
│                     ┌─────────────────────────────────┐                    │
│                     │    WAF Rules:                   │                    │
│                     │    - Rate Limiting              │                    │
│                     │    - SQL Injection Protection   │                    │
│                     │    - XSS Protection             │                    │
│                     └─────────────────────────────────┘                    │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Application Load Balancer                             │
│                            (SSL Termination)                                │
└─────────────────────────────────────────────────────────────────────────────┘
                    │                                      │
                    ▼                                      ▼
┌───────────────────────────────┐      ┌───────────────────────────────┐
│      Public Subnet AZ-1       │      │      Public Subnet AZ-2       │
│   ┌─────────────────────┐    │      │   ┌─────────────────────┐    │
│   │    NAT Gateway 1    │    │      │   │    NAT Gateway 2    │    │
│   └─────────────────────┘    │      │   └─────────────────────┘    │
└───────────────────────────────┘      └───────────────────────────────┘
                    │                                      │
                    ▼                                      ▼
┌───────────────────────────────┐      ┌───────────────────────────────┐
│     Private Subnet AZ-1       │      │     Private Subnet AZ-2       │
│                               │      │                               │
│  ┌──────────────────────────┐│      │┌──────────────────────────┐   │
│  │   ECS Fargate Tasks      ││      ││   ECS Fargate Tasks      │   │
│  │  ┌──────────────────┐   ││      ││  ┌──────────────────┐   │   │
│  │  │   API Service     │   ││      ││  │   API Service     │   │   │
│  │  │   (Node.js)       │   ││      ││  │   (Node.js)       │   │   │
│  │  └──────────────────┘   ││      ││  └──────────────────┘   │   │
│  │  ┌──────────────────┐   ││      ││  ┌──────────────────┐   │   │
│  │  │ Frontend Service  │   ││      ││  │ Frontend Service  │   │   │
│  │  │   (React)         │   ││      ││  │   (React)         │   │   │
│  │  └──────────────────┘   ││      ││  └──────────────────┘   │   │
│  └──────────────────────────┘│      │└──────────────────────────┘   │
└───────────────────────────────┘      └───────────────────────────────┘
                    │                                      │
         ┌──────────┼──────────────────────────────────────┼──────────┐
         │          │                                      │          │
         ▼          ▼                                      ▼          ▼
┌──────────────────────────┐                    ┌──────────────────────────┐
│   RDS PostgreSQL         │                    │   ElastiCache Redis      │
│   (Multi-AZ)             │                    │   (Multi-AZ Cluster)     │
│                          │                    │                          │
│  Primary: AZ-1           │                    │  Primary: AZ-1           │
│  Standby: AZ-2           │                    │  Replica: AZ-2           │
└──────────────────────────┘                    └──────────────────────────┘
```

## Detailed Component Architecture

### 1. Edge Layer (CloudFront + WAF)

```
┌─────────────────────────────────────────────────────────────┐
│                     CloudFront Distribution                  │
├─────────────────────────────────────────────────────────────┤
│ Origins:                                                     │
│ - ALB (Application Load Balancer)                          │
│                                                             │
│ Behaviors:                                                 │
│ - /api/* → No cache, forward all headers                   │
│ - /* → Cache static assets (1 hour default)                │
│                                                             │
│ Security:                                                   │
│ - AWS WAF attached                                         │
│ - SSL/TLS 1.2+ only                                       │
│ - Custom domain with ACM certificate                       │
└─────────────────────────────────────────────────────────────┘
```

### 2. Compute Layer (ECS Fargate)

```
┌─────────────────────────────────────────────────────────────┐
│                      ECS Cluster                            │
├─────────────────────────────────────────────────────────────┤
│ API Service:                                                │
│ ┌─────────────────────────────────────────────────────┐   │
│ │ Task Definition:                                      │   │
│ │ - CPU: 1024 (1 vCPU)                                │   │
│ │ - Memory: 2048 MB                                   │   │
│ │ - Port: 3001                                        │   │
│ │ - Environment: Production                           │   │
│ │                                                      │   │
│ │ Auto-scaling:                                        │   │
│ │ - Min: 2 tasks                                      │   │
│ │ - Max: 20 tasks                                     │   │
│ │ - Target CPU: 70%                                   │   │
│ │ - Target Memory: 80%                                │   │
│ └─────────────────────────────────────────────────────┘   │
│                                                             │
│ Frontend Service:                                           │
│ ┌─────────────────────────────────────────────────────┐   │
│ │ Task Definition:                                      │   │
│ │ - CPU: 512 (0.5 vCPU)                              │   │
│ │ - Memory: 1024 MB                                   │   │
│ │ - Port: 3000                                        │   │
│ │ - Static React App                                  │   │
│ │                                                      │   │
│ │ Auto-scaling:                                        │   │
│ │ - Min: 2 tasks                                      │   │
│ │ - Max: 10 tasks                                     │   │
│ │ - Target CPU: 70%                                   │   │
│ └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 3. Data Layer

```
┌─────────────────────────────────────────────────────────────┐
│                    RDS PostgreSQL                           │
├─────────────────────────────────────────────────────────────┤
│ Configuration:                                              │
│ - Engine: PostgreSQL 15.4                                  │
│ - Instance: db.t3.medium                                   │
│ - Storage: 100GB (auto-scale to 1TB)                      │
│ - Multi-AZ: Enabled                                        │
│ - Backups: 30 days retention                              │
│ - Encryption: At rest (KMS)                               │
│                                                             │
│ Performance:                                                │
│ - Performance Insights: Enabled                            │
│ - Enhanced Monitoring: 60 seconds                         │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   ElastiCache Redis                         │
├─────────────────────────────────────────────────────────────┤
│ Configuration:                                              │
│ - Engine: Redis 7.x                                        │
│ - Node Type: cache.r6g.large (12GB)                       │
│ - Nodes: 2 (Primary + Replica)                           │
│ - Multi-AZ: Enabled                                        │
│ - Automatic Failover: Enabled                             │
│                                                             │
│ Security:                                                   │
│ - Encryption in transit: Enabled                          │
│ - Encryption at rest: Enabled                             │
│ - Auth Token: Required                                     │
└─────────────────────────────────────────────────────────────┘
```

### 4. Authentication Layer (Cognito)

```
┌─────────────────────────────────────────────────────────────┐
│                    AWS Cognito                              │
├─────────────────────────────────────────────────────────────┤
│ User Pool:                                                  │
│ ┌─────────────────────────────────────────────────────┐   │
│ │ Settings:                                            │   │
│ │ - MFA: Optional (TOTP)                              │   │
│ │ - Password Policy: Strong (12+ chars)               │   │
│ │ - Account Recovery: Email                           │   │
│ │                                                      │   │
│ │ Attributes:                                          │   │
│ │ - email (required, unique)                          │   │
│ │ - role (custom)                                     │   │
│ │ - plan (custom)                                     │   │
│ │ - bitcoin_address (custom)                          │   │
│ └─────────────────────────────────────────────────────┘   │
│                                                             │
│ Identity Providers:                                         │
│ ┌─────────────────────────────────────────────────────┐   │
│ │ - Google OAuth 2.0                                   │   │
│ │ - GitHub OAuth 2.0                                   │   │
│ │ - SAML (future)                                      │   │
│ └─────────────────────────────────────────────────────┘   │
│                                                             │
│ App Clients:                                                │
│ ┌─────────────────────────────────────────────────────┐   │
│ │ Web Client:                                          │   │
│ │ - OAuth 2.0 flows: Authorization Code                │   │
│ │ - Callback URLs: Production domains                  │   │
│ │ - Token Expiration: 1hr (access), 30d (refresh)     │   │
│ └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 5. Secrets Management

```
┌─────────────────────────────────────────────────────────────┐
│                 AWS Secrets Manager                         │
├─────────────────────────────────────────────────────────────┤
│ Secrets:                                                    │
│ - /usp/production/db-credentials                           │
│ - /usp/production/jwt-secret                               │
│ - /usp/production/oauth-credentials                        │
│ - /usp/production/redis-auth                               │
│ - /usp/production/bitcoin-rpc                              │
│                                                             │
│ Features:                                                   │
│ - Automatic rotation (30 days)                             │
│ - Encryption at rest (KMS)                                 │
│ - IAM-based access control                                 │
│ - Audit logging via CloudTrail                             │
└─────────────────────────────────────────────────────────────┘
```

### 6. Monitoring & Observability

```
┌─────────────────────────────────────────────────────────────┐
│                    CloudWatch                               │
├─────────────────────────────────────────────────────────────┤
│ Dashboards:                                                 │
│ - Production Overview                                       │
│ - API Performance                                          │
│ - Database Metrics                                         │
│ - Cost & Usage                                             │
│                                                             │
│ Alarms:                                                     │
│ ┌─────────────────────────────────────────────────────┐   │
│ │ Critical:                                            │   │
│ │ - API 5XX errors > 1% (1 min)                      │   │
│ │ - Database CPU > 80% (5 min)                       │   │
│ │ - ECS tasks unhealthy                              │   │
│ │                                                      │   │
│ │ Warning:                                             │   │
│ │ - API latency > 1s (p99)                           │   │
│ │ - Redis memory > 80%                               │   │
│ │ - Failed authentication > 100/min                   │   │
│ └─────────────────────────────────────────────────────┘   │
│                                                             │
│ Logs:                                                       │
│ - /ecs/usp-production-api                                  │
│ - /ecs/usp-production-frontend                             │
│ - /aws/rds/usp-production                                  │
│ - /aws/elasticache/usp-production                          │
└─────────────────────────────────────────────────────────────┘
```

## Security Architecture

### Network Security

```
┌─────────────────────────────────────────────────────────────┐
│                   Security Groups                           │
├─────────────────────────────────────────────────────────────┤
│ ALB Security Group:                                         │
│ - Inbound: 443 from CloudFront                             │
│ - Outbound: 3000-3001 to ECS tasks                        │
│                                                             │
│ ECS Tasks Security Group:                                   │
│ - Inbound: 3000-3001 from ALB                             │
│ - Outbound: 5432 to RDS, 6379 to Redis, 443 to Internet  │
│                                                             │
│ RDS Security Group:                                         │
│ - Inbound: 5432 from ECS tasks                            │
│ - Outbound: None                                           │
│                                                             │
│ Redis Security Group:                                        │
│ - Inbound: 6379 from ECS tasks                            │
│ - Outbound: None                                           │
└─────────────────────────────────────────────────────────────┘
```

### IAM Roles

```
┌─────────────────────────────────────────────────────────────┐
│                      IAM Roles                              │
├─────────────────────────────────────────────────────────────┤
│ ECS Task Execution Role:                                    │
│ - Pull images from ECR                                      │
│ - Write logs to CloudWatch                                 │
│ - Read secrets from Secrets Manager                        │
│                                                             │
│ ECS Task Role:                                              │
│ - Access S3 for file uploads                               │
│ - Publish to SNS for notifications                         │
│ - Read from Parameter Store                                │
│                                                             │
│ RDS Enhanced Monitoring Role:                               │
│ - Write RDS metrics to CloudWatch                          │
│                                                             │
│ Backup Role:                                                │
│ - Create and manage AWS Backup snapshots                   │
└─────────────────────────────────────────────────────────────┘
```

## Data Flow

### Authentication Flow

```
User → CloudFront → ALB → API Service → Cognito
                                     ↓
                              Validate Token
                                     ↓
                            Return User Context
                                     ↓
                              Redis (Cache)
                                     ↓
                            PostgreSQL (Store)
```

### API Request Flow

```
1. User makes API request
2. CloudFront checks WAF rules
3. Request forwarded to ALB
4. ALB routes to healthy ECS task
5. API validates JWT token
6. Check Redis cache for data
7. If cache miss, query PostgreSQL
8. Update Redis cache
9. Return response to user
```

## Disaster Recovery

### Backup Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                    Backup Schedule                          │
├─────────────────────────────────────────────────────────────┤
│ RDS:                                                        │
│ - Automated backups: Daily (30 day retention)              │
│ - Manual snapshots: Weekly (90 day retention)              │
│ - Point-in-time recovery: Enabled                          │
│                                                             │
│ ElastiCache:                                                │
│ - Automated snapshots: Daily (7 day retention)             │
│                                                             │
│ ECS Task Definitions:                                       │
│ - Version controlled in Git                                │
│ - Previous 10 versions retained in ECS                     │
│                                                             │
│ Secrets Manager:                                            │
│ - Version history maintained                               │
│ - Previous versions accessible for 30 days                 │
└─────────────────────────────────────────────────────────────┘
```

### Recovery Time Objectives

- **RTO (Recovery Time Objective)**: 4 hours
- **RPO (Recovery Point Objective)**: 1 hour

## Cost Optimization

### Reserved Capacity

- RDS: 1-year reserved instance (40% savings)
- ElastiCache: 1-year reserved nodes (35% savings)
- Fargate: Compute Savings Plan (20% savings)

### Auto-scaling Policies

- Scale down during off-peak hours (nights/weekends)
- Aggressive scale-up during peak traffic
- Predictive scaling based on historical patterns

---

**Note**: This architecture is designed for high availability, security, and scalability while maintaining cost efficiency for the Universal Stamps Protocol production environment.