# ElastiCache Cost Analysis - Universal Stamps Protocol

## Executive Summary

This document provides a comprehensive cost analysis for ElastiCache options in the Universal Stamps Protocol (USP) deployment. We compare ElastiCache Serverless vs standard cluster configurations to help make informed decisions based on workload patterns and budget constraints.

## Table of Contents

1. [Cost Comparison Overview](#cost-comparison-overview)
2. [ElastiCache Serverless Analysis](#elasticache-serverless-analysis)
3. [ElastiCache Cluster Analysis](#elasticache-cluster-analysis)
4. [Cost Scenarios by Workload](#cost-scenarios-by-workload)
5. [Recommendations Matrix](#recommendations-matrix)
6. [Break-even Analysis](#break-even-analysis)
7. [Cost Optimization Strategies](#cost-optimization-strategies)

## Cost Comparison Overview

### Pricing Models

| Service Type | Pricing Structure | Primary Use Case |
|--------------|-------------------|------------------|
| **ElastiCache Serverless** | Pay-per-use (ECPUs + Storage) | Variable/unpredictable workloads |
| **ElastiCache Cluster** | Fixed hourly rates per node | Predictable/steady workloads |

### Key Pricing Factors

- **ECPUs (Elastic Compute Processing Units)**: Serverless compute capacity
- **Storage**: Data storage in GB 
- **Node Type**: Instance size for cluster deployments
- **Multi-AZ**: High availability adds ~50% cost
- **Data Transfer**: Negligible for most USP workloads

## ElastiCache Serverless Analysis

### Pricing Structure (US-East-1)

```
Base Pricing:
- ECPUs: $0.125 per ECPU-hour
- Storage: $0.034 per GB-month
- Minimum: No minimum charges
- Scaling: Automatic (0-40,000 ECPUs)
```

### Performance Characteristics

- **Auto-scaling**: 0 to configured maximum ECPUs
- **Storage**: Up to 5TB per cache
- **Latency**: Sub-millisecond response times
- **Availability**: Multi-AZ by default

### Cost Examples (Monthly)

#### Light Usage Pattern
```
Scenario: Development/staging environment
- Average ECPUs: 50 (4 hours/day)
- Storage: 1 GB
- Calculation:
  * ECPUs: 50 × 4 hours × 30 days × $0.125 = $750
  * Storage: 1 GB × $0.034 = $0.034
  * Monthly Total: ~$750
```

#### Moderate Usage Pattern
```
Scenario: Small production app (<1000 req/min)
- Average ECPUs: 200 (12 hours/day peak)
- Storage: 3 GB
- Calculation:
  * ECPUs: 200 × 12 hours × 30 days × $0.125 = $9,000
  * Storage: 3 GB × $0.034 = $0.10
  * Monthly Total: ~$9,000
```

#### Heavy Usage Pattern
```
Scenario: High-traffic application (>5000 req/min)
- Average ECPUs: 1000 (24 hours/day)
- Storage: 5 GB
- Calculation:
  * ECPUs: 1000 × 24 hours × 30 days × $0.125 = $90,000
  * Storage: 5 GB × $0.034 = $0.17
  * Monthly Total: ~$90,000
```

### USP-Specific Configuration

Based on our Terraform configuration (`redis_max_ecpu = 5000`, `redis_max_storage_gb = 5`):

```
Maximum Possible Cost (if fully utilized):
- ECPUs: 5000 × 24 × 30 × $0.125 = $450,000/month
- Storage: 5 GB × $0.034 = $0.17/month
- Total Maximum: $450,000/month
```

**⚠️ Cost Alert**: Current configuration allows very high costs. Consider lowering `redis_max_ecpu` for cost control.

## ElastiCache Cluster Analysis

### Popular Node Types & Pricing (US-East-1)

| Node Type | vCPUs | Memory | Network | Hourly Rate | Monthly Cost |
|-----------|--------|--------|---------|-------------|--------------|
| `cache.t3.micro` | 2 | 0.5 GB | Low | $0.017 | $12.24 |
| `cache.t3.small` | 2 | 1.4 GB | Low | $0.034 | $24.48 |
| `cache.t3.medium` | 2 | 3.2 GB | Low | $0.068 | $48.96 |
| `cache.r6g.large` | 2 | 12.32 GB | Up to 10 Gbps | $0.201 | $144.72 |
| `cache.r6g.xlarge` | 4 | 25.05 GB | Up to 10 Gbps | $0.403 | $290.16 |
| `cache.r6g.2xlarge` | 8 | 50.39 GB | Up to 10 Gbps | $0.806 | $580.32 |

### Multi-AZ Costs

For production workloads with `multi_az_enabled = true`:
- **Additional Cost**: ~100% (doubles the cost)
- **Example**: `cache.r6g.large` with Multi-AZ = $289.44/month

### USP-Specific Configuration

Current Terraform defaults:
```hcl
redis_node_type = "cache.t3.micro"  # $12.24/month
num_cache_clusters = 1              # Single node
multi_az_enabled = false (staging)  # No additional cost
multi_az_enabled = true (production) # +100% cost
```

## Cost Scenarios by Workload

### Development Environment

| Option | Configuration | Monthly Cost | Pros | Cons |
|--------|---------------|--------------|------|------|
| **Local Redis** | Docker container | $0 | Free, full control | No persistence, manual setup |
| **Serverless** | 10 ECPUs avg | $45 | Auto-scaling, managed | Slight latency overhead |
| **t3.micro** | Single node | $12.24 | Predictable cost | Fixed capacity |

**Recommendation**: Local Redis for development, t3.micro for shared dev environments.

### Staging Environment

| Option | Configuration | Monthly Cost | Pros | Cons |
|--------|---------------|--------------|------|------|
| **Serverless** | 100 ECPUs avg | $450 | Production-like scaling | Higher cost |
| **t3.small** | Single node | $24.48 | Cost-effective | Limited capacity |
| **t3.medium** | Single node | $48.96 | Better performance | Fixed capacity |

**Recommendation**: t3.small for basic staging, Serverless for load testing.

### Production Environment (Low Traffic)

**Workload**: <1000 requests/min, 10-50 concurrent users

| Option | Configuration | Monthly Cost | Pros | Cons |
|--------|---------------|--------------|------|------|
| **Serverless** | 200 ECPUs avg | $900 | Auto-scaling | Higher cost for steady loads |
| **r6g.large** | Single AZ | $144.72 | Predictable, sufficient | No auto-scaling |
| **r6g.large** | Multi-AZ | $289.44 | High availability | Higher cost |

**Recommendation**: r6g.large Multi-AZ for reliability at lower cost.

### Production Environment (High Traffic)

**Workload**: >5000 requests/min, 200+ concurrent users

| Option | Configuration | Monthly Cost | Pros | Cons |
|--------|---------------|--------------|------|------|
| **Serverless** | 1000+ ECPUs | $4,500+ | Perfect scaling | Very expensive |
| **r6g.2xlarge** | Multi-AZ | $1,160.64 | High performance | Fixed capacity |
| **r6g.xlarge cluster** | 3 nodes Multi-AZ | $1,740.96 | Distributed load | Complex management |

**Recommendation**: r6g.2xlarge Multi-AZ with monitoring for upgrade decisions.

## Recommendations Matrix

### By Environment Type

| Environment | Traffic Level | Recommended Option | Monthly Cost | Configuration |
|-------------|---------------|-------------------|--------------|---------------|
| **Development** | Any | Local Redis | $0 | Docker container |
| **Staging** | Light | cache.t3.small | $24.48 | Single node |
| **Staging** | Load testing | Serverless | $100-500 | Auto-scaling |
| **Production** | <500 req/min | cache.r6g.large | $289.44 | Multi-AZ |
| **Production** | 500-2000 req/min | cache.r6g.large | $289.44 | Multi-AZ + monitoring |
| **Production** | 2000-5000 req/min | cache.r6g.xlarge | $580.32 | Multi-AZ |
| **Production** | >5000 req/min | cache.r6g.2xlarge | $1,160.64 | Multi-AZ |
| **Production** | Highly variable | Serverless | $500-2000 | Conservative limits |

### By Use Case Pattern

| Usage Pattern | Serverless Cost | Cluster Cost | Winner | Reason |
|---------------|-----------------|--------------|--------|--------|
| **Steady 24/7** | $4,500+ | $289-1160 | Cluster | Predictable usage |
| **Business hours only** | $1,500 | $289-1160 | Depends | Break-even analysis needed |
| **Seasonal spikes** | $500-5000 | $1,160 | Serverless | Handles peaks efficiently |
| **Development/testing** | $45-450 | $12-49 | Cluster | Lower baseline cost |

## Break-even Analysis

### Serverless vs r6g.large (Multi-AZ)

**Cluster Cost**: $289.44/month (fixed)
**Serverless Cost**: $0.125 per ECPU-hour

```
Break-even ECPUs per month:
$289.44 ÷ $0.125 = 2,315.5 ECPU-hours/month

Daily break-even: 77 ECPU-hours
Hourly break-even: 3.2 ECPUs (if 24/7)
```

**Rule of Thumb**: If you consistently need >77 ECPU-hours per day, clusters are cheaper.

### USP Application Analysis

Based on USP rate limiting (1000 req/min max) and caching needs:

```
Estimated ECPU usage:
- Rate limiting operations: ~0.1 ECPUs per 1000 req/min
- Session caching: ~0.2 ECPUs per 100 active sessions
- Bitcoin transaction caching: ~0.1 ECPUs per transaction

Typical load: 500 req/min, 50 sessions, 10 tx/hour
Estimated ECPUs: 0.05 + 0.1 + 0.001 = ~0.15 ECPUs consistently
```

**Conclusion**: For USP workloads, even t3.micro ($12/month) is more cost-effective than Serverless.

## Cost Optimization Strategies

### 1. Environment-Specific Configuration

```hcl
# Terraform variable suggestions
variable "redis_configuration" {
  type = map(object({
    use_serverless = bool
    node_type      = string
    multi_az       = bool
    max_ecpu       = number
  }))
  
  default = {
    development = {
      use_serverless = false
      node_type      = "cache.t3.micro"
      multi_az       = false
      max_ecpu       = 100
    }
    staging = {
      use_serverless = false
      node_type      = "cache.t3.small"
      multi_az       = false
      max_ecpu       = 500
    }
    production = {
      use_serverless = false
      node_type      = "cache.r6g.large"
      multi_az       = true
      max_ecpu       = 1000
    }
  }
}
```

### 2. Monitoring and Alerting

```hcl
# Cost monitoring alarms
resource "aws_cloudwatch_metric_alarm" "redis_cost_alert" {
  alarm_name          = "redis-monthly-cost-alert"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "EstimatedCharges"
  namespace           = "AWS/Billing"
  period              = "86400"  # Daily
  statistic           = "Maximum"
  threshold           = "100"    # $100/day = ~$3000/month
  alarm_description   = "Redis costs exceeding budget"
  alarm_actions       = [aws_sns_topic.cost_alerts.arn]
  
  dimensions = {
    ServiceName = "AmazonElastiCache"
  }
}
```

### 3. Reserved Instance Savings

For predictable workloads (clusters only):

| Term | Upfront | Hourly Savings | Annual Savings |
|------|---------|----------------|----------------|
| 1 Year | No Upfront | ~23% | ~$800 |
| 1 Year | Partial Upfront | ~35% | ~$1,200 |
| 1 Year | All Upfront | ~38% | ~$1,300 |
| 3 Year | All Upfront | ~60% | ~$2,100 |

### 4. Scheduled Scaling

For development environments:
```bash
# Start Redis cluster at 9 AM
aws elasticache modify-replication-group \
  --replication-group-id dev-redis \
  --apply-immediately

# Stop Redis cluster at 6 PM (not possible with ElastiCache)
# Use EC2 with Redis instead for true on/off capability
```

## Implementation Recommendations

### Immediate Actions

1. **Reduce ECPU Limit**: Change `redis_max_ecpu` from 5000 to 1000 to prevent cost overruns
2. **Environment Separation**: Use different configurations per environment
3. **Cost Monitoring**: Implement billing alerts at $100, $500, $1000 thresholds

### Updated Terraform Configuration

```hcl
# Cost-optimized defaults
variable "redis_max_ecpu" {
  description = "Maximum ECPUs for ElastiCache Serverless"
  type        = number
  default     = 1000  # Reduced from 5000
}

variable "use_elasticache_serverless" {
  description = "Use ElastiCache Serverless instead of standard cluster"
  type        = bool
  # Cost-based default: false for development, true for variable production workloads
  default     = false
}

# Environment-specific overrides
locals {
  redis_config = {
    development = {
      use_serverless = false
      node_type      = "cache.t3.micro"
      max_ecpu       = 100
    }
    staging = {
      use_serverless = false
      node_type      = "cache.t3.small" 
      max_ecpu       = 500
    }
    production = {
      use_serverless = var.production_traffic_pattern == "variable" ? true : false
      node_type      = "cache.r6g.large"
      max_ecpu       = 1000
    }
  }
}
```

## Conclusion

### Key Takeaways

1. **For USP Workloads**: Standard clusters are typically more cost-effective due to predictable caching patterns
2. **Cost Control**: Current Serverless configuration could result in $450K/month bills - immediate attention needed
3. **Environment Strategy**: Use t3.micro for dev, t3.small for staging, r6g.large+ for production
4. **Monitoring**: Implement cost alerts to prevent budget overruns

### Final Recommendation

```
Environment Recommendations:
✅ Development: cache.t3.micro ($12/month)
✅ Staging: cache.t3.small ($24/month)  
✅ Production: cache.r6g.large Multi-AZ ($289/month)
⚠️  High-scale Production: Consider Serverless with strict limits
```

**Total monthly ElastiCache budget**: $325 for all environments vs potential $450,000+ with current Serverless limits.

---

*Generated by: aws-devops-engineer*  
*Date: 2025-08-12*  
*Purpose: Provide cost analysis for ElastiCache deployment decisions*