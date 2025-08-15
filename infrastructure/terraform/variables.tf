# Universal Stamps Protocol Terraform Variables

variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "eu-central-1"
}

variable "environment" {
  description = "Environment name (staging, production)"
  type        = string

  validation {
    condition     = contains(["staging", "production", "development"], var.environment)
    error_message = "Environment must be one of: staging, production, development."
  }
}

variable "project_name" {
  description = "Project name for resource naming"
  type        = string
  default     = "usp"
}

variable "availability_zones" {
  description = "Number of availability zones to use"
  type        = list(string)
  default     = ["eu-central-1a", "eu-central-1b"]
}

# VPC Configuration
variable "vpc_cidr" {
  description = "CIDR block for VPC"
  type        = string
  default     = "10.0.0.0/16"
}

# ECS Configuration
variable "ecs_api_cpu" {
  description = "CPU units for API service (1024 = 1 vCPU)"
  type        = number
  default     = 512
}

variable "ecs_api_memory" {
  description = "Memory for API service (MB)"
  type        = number
  default     = 1024
}

variable "ecs_api_desired_count" {
  description = "Desired number of API tasks"
  type        = number
  default     = 2
}

variable "ecs_api_min_capacity" {
  description = "Minimum number of API tasks"
  type        = number
  default     = 1
}

variable "ecs_api_max_capacity" {
  description = "Maximum number of API tasks"
  type        = number
  default     = 10
}

variable "ecs_frontend_cpu" {
  description = "CPU units for frontend service"
  type        = number
  default     = 256
}

variable "ecs_frontend_memory" {
  description = "Memory for frontend service (MB)"
  type        = number
  default     = 512
}

variable "ecs_frontend_desired_count" {
  description = "Desired number of frontend tasks"
  type        = number
  default     = 2
}

variable "ecs_frontend_min_capacity" {
  description = "Minimum number of frontend tasks"
  type        = number
  default     = 1
}

variable "ecs_frontend_max_capacity" {
  description = "Maximum number of frontend tasks"
  type        = number
  default     = 5
}

# RDS Configuration
variable "rds_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t3.micro"
}

variable "rds_allocated_storage" {
  description = "RDS allocated storage (GB)"
  type        = number
  default     = 20
}

variable "rds_max_allocated_storage" {
  description = "RDS maximum allocated storage for autoscaling (GB)"
  type        = number
  default     = 100
}

variable "db_name" {
  description = "Database name"
  type        = string
  default     = "usp_database"
}

variable "db_username" {
  description = "Database username"
  type        = string
  default     = "usp_user"
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

# Redis Configuration
# Cost Analysis: See infrastructure/ELASTICACHE-COST-ANALYSIS.md for detailed pricing comparison
variable "redis_node_type" {
  description = "ElastiCache Redis node type"
  type        = string
  default     = "cache.t3.micro"

  # COST IMPLICATIONS:
  # cache.t3.micro   = $12.24/month  (0.5GB RAM) - Development
  # cache.t3.small   = $24.48/month  (1.4GB RAM) - Staging  
  # cache.t3.medium  = $48.96/month  (3.2GB RAM) - Light Production
  # cache.r6g.large  = $144.72/month (12GB RAM)  - Production
  # cache.r6g.xlarge = $290.16/month (25GB RAM)  - High Traffic
  # Add ~100% for Multi-AZ in production environments
}

variable "use_elasticache_serverless" {
  description = "Use ElastiCache Serverless instead of standard cluster"
  type        = bool
  default     = false # Changed from true - clusters typically more cost-effective for predictable workloads

  # COST DECISION MATRIX:
  # Use Serverless (true) when:
  #   - Highly variable traffic patterns
  #   - Seasonal workloads with unpredictable spikes
  #   - You need automatic scaling without capacity planning
  #   - Cost: $0.125 per ECPU-hour + $0.034 per GB-month
  #
  # Use Cluster (false) when:
  #   - Predictable traffic patterns
  #   - Cost optimization is priority
  #   - Steady-state workloads
  #   - Break-even: >77 ECPU-hours/day favors clusters
}

variable "redis_max_storage_gb" {
  description = "Maximum storage for ElastiCache Serverless in GB"
  type        = number
  default     = 5

  # COST IMPACT: $0.034 per GB per month
  # 5GB = $0.17/month (negligible cost)
  # Storage scales automatically within this limit
}

variable "redis_max_ecpu" {
  description = "Maximum ECPUs for ElastiCache Serverless"
  type        = number
  default     = 1000 # REDUCED from 5000 to prevent cost overruns

  # ⚠️  CRITICAL COST CONTROL:
  # This setting prevents runaway costs. Current calculation:
  # 1000 ECPUs × 24 hours × 30 days × $0.125 = $90,000/month maximum
  # 
  # RECOMMENDED LIMITS:
  # Development: 100 ECPUs  ($450/month max)
  # Staging:     500 ECPUs  ($2,250/month max)  
  # Production: 1000 ECPUs  ($4,500/month max)
  #
  # COMPARISON: r6g.large cluster = $289/month (Multi-AZ)
  # Serverless only cost-effective if <77 ECPU-hours/day average
}

variable "redis_num_cache_clusters" {
  description = "Number of Redis cache clusters"
  type        = number
  default     = 1
}

variable "redis_auth_token" {
  description = "Redis authentication token"
  type        = string
  sensitive   = true
  default     = ""
}

# Load Balancer Configuration
variable "ssl_certificate_arn" {
  description = "SSL certificate ARN for HTTPS listener"
  type        = string
  default     = ""
}

# Container Images
variable "api_image" {
  description = "API container image"
  type        = string
  default     = ""
}

variable "frontend_image" {
  description = "Frontend container image"
  type        = string
  default     = ""
}

variable "image_tag" {
  description = "Container image tag"
  type        = string
  default     = "latest"
}

variable "ecr_registry" {
  description = "ECR registry URL"
  type        = string
  default     = ""
}

# Environment Variables for Containers
variable "bitcoin_network" {
  description = "Bitcoin network (regtest, testnet, mainnet)"
  type        = string
  default     = "regtest"
}

variable "bitcoin_rpc_host" {
  description = "Bitcoin RPC host"
  type        = string
  default     = ""
}

variable "bitcoin_rpc_port" {
  description = "Bitcoin RPC port"
  type        = string
  default     = "18443"
}

variable "bitcoin_rpc_user" {
  description = "Bitcoin RPC username"
  type        = string
  default     = "admin"
}

variable "bitcoin_rpc_password" {
  description = "Bitcoin RPC password"
  type        = string
  sensitive   = true
  default     = "password"
}

# API Configuration
variable "jwt_secret" {
  description = "JWT secret for API authentication"
  type        = string
  sensitive   = true
}

variable "api_cors_origin" {
  description = "CORS origin for API"
  type        = string
  default     = "*"
}

# Monitoring Configuration
variable "enable_monitoring" {
  description = "Enable CloudWatch monitoring and alarms"
  type        = bool
  default     = true
}

variable "alarm_email" {
  description = "Email for CloudWatch alarms"
  type        = string
  default     = ""
}

# OAuth Configuration Variables
variable "google_oauth_client_id" {
  description = "Google OAuth 2.0 Client ID"
  type        = string
  sensitive   = true
  default     = ""
}

variable "google_oauth_client_secret" {
  description = "Google OAuth 2.0 Client Secret"
  type        = string
  sensitive   = true
  default     = ""
}

variable "github_oauth_client_id" {
  description = "GitHub OAuth App Client ID"
  type        = string
  sensitive   = true
  default     = ""
}

variable "github_oauth_client_secret" {
  description = "GitHub OAuth App Client Secret"
  type        = string
  sensitive   = true
  default     = ""
}

# Additional Production Variables
variable "mock_bitcoin_calls" {
  description = "Mock Bitcoin RPC calls for testing"
  type        = bool
  default     = false
}

variable "enable_debug" {
  description = "Enable debug logging"
  type        = bool
  default     = false
}

variable "bitcoin_testnet_endpoint" {
  description = "Bitcoin testnet endpoint URL"
  type        = string
  default     = ""
}

variable "bitcoin_private_key_encrypted" {
  description = "Encrypted Bitcoin private key for transactions"
  type        = string
  sensitive   = true
  default     = ""
}

# Cost Monitoring Configuration
variable "enable_cost_monitoring" {
  description = "Enable cost monitoring and budget alerts"
  type        = bool
  default     = true
}

variable "monthly_budget_limit" {
  description = "Monthly budget limit in USD for cost alerts"
  type        = number
  default     = 1000

  # RECOMMENDED BUDGETS BY ENVIRONMENT:
  # Development: $100/month  (mostly t3.micro instances)
  # Staging:     $500/month  (moderate resources for testing)
  # Production: $1000/month  (includes Multi-AZ, monitoring, backups)
  #
  # MAJOR COST COMPONENTS:
  # - ElastiCache: $12-289/month depending on configuration
  # - RDS: $15-50/month (t3.micro to t3.small)
  # - ECS Fargate: $50-200/month depending on utilization
  # - Load Balancer: $18/month base cost
  # - Data Transfer: Variable, typically $10-50/month
}

variable "cost_alert_thresholds" {
  description = "Cost alert thresholds as percentage of monthly budget"
  type        = list(number)
  default     = [50, 80, 95]

  # Creates alerts at 50%, 80%, and 95% of monthly budget
  # Helps prevent surprise bills and enables proactive cost management
}

# Auto Scaling Configuration
variable "enable_autoscaling" {
  description = "Enable ECS auto scaling"
  type        = bool
  default     = true
}

variable "cpu_target_value" {
  description = "Target CPU utilization for auto scaling"
  type        = number
  default     = 70
}

variable "memory_target_value" {
  description = "Target memory utilization for auto scaling"
  type        = number
  default     = 80
}

# Backup Configuration
variable "backup_retention_days" {
  description = "RDS backup retention period in days"
  type        = number
  default     = 7
}

# Security Configuration
variable "enable_deletion_protection" {
  description = "Enable deletion protection for critical resources"
  type        = bool
  default     = false
}

variable "enable_encryption" {
  description = "Enable encryption for data at rest"
  type        = bool
  default     = true
}

# Logging Configuration
variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 30
}

# Cost Optimization
variable "use_spot_instances" {
  description = "Use Fargate Spot instances for cost optimization"
  type        = bool
  default     = false

  # COST SAVINGS: Up to 70% discount on Fargate costs
  # TRADE-OFFS: Tasks may be interrupted with 2-minute notice
  # RECOMMENDATION: Use for development/staging, not production
}

# Environment-specific Redis cost optimization
variable "environment_redis_config" {
  description = "Environment-specific Redis configurations for cost optimization"
  type = map(object({
    use_serverless   = bool
    node_type        = string
    max_ecpu         = number
    enable_multi_az  = bool
    backup_retention = number
  }))

  default = {
    development = {
      use_serverless   = false
      node_type        = "cache.t3.micro" # $12.24/month
      max_ecpu         = 100              # $450/month max if serverless
      enable_multi_az  = false            # No additional cost
      backup_retention = 1                # Minimal backup cost
    }

    staging = {
      use_serverless   = false
      node_type        = "cache.t3.small" # $24.48/month
      max_ecpu         = 500              # $2,250/month max if serverless  
      enable_multi_az  = false            # Single AZ for cost savings
      backup_retention = 3                # Short backup retention
    }

    production = {
      use_serverless   = false             # Clusters more cost-effective for steady loads
      node_type        = "cache.r6g.large" # $144.72/month ($289.44 with Multi-AZ)
      max_ecpu         = 1000              # $4,500/month max if serverless
      enable_multi_az  = true              # High availability (+100% cost)
      backup_retention = 7                 # Full backup retention
    }
  }

  # Usage in configuration:
  # use_elasticache_serverless = lookup(var.environment_redis_config[var.environment], "use_serverless", false)
  # redis_node_type = lookup(var.environment_redis_config[var.environment], "node_type", "cache.t3.micro")
}

variable "enable_lifecycle_policies" {
  description = "Enable lifecycle policies for cost optimization"
  type        = bool
  default     = true
}

# Development Configuration
variable "enable_debug" {
  description = "Enable debug mode for development"
  type        = bool
  default     = false
}

variable "mock_bitcoin_calls" {
  description = "Mock Bitcoin API calls for development"
  type        = bool
  default     = false
}

# Performance Configuration
variable "enable_performance_insights" {
  description = "Enable RDS Performance Insights"
  type        = bool
  default     = false
}

variable "enable_container_insights" {
  description = "Enable ECS Container Insights"
  type        = bool
  default     = true
}

# Networking Configuration
variable "enable_vpc_flow_logs" {
  description = "Enable VPC Flow Logs"
  type        = bool
  default     = false
}

# CloudFront Configuration
variable "cloudfront_aliases" {
  description = "List of alternate domain names (CNAMEs) for CloudFront distribution"
  type        = list(string)
  default     = []
}

variable "cloudfront_price_class" {
  description = "CloudFront price class (PriceClass_All, PriceClass_200, PriceClass_100)"
  type        = string
  default     = "PriceClass_100"
}

variable "cloudfront_certificate_arn" {
  description = "SSL certificate ARN for CloudFront (must be in us-east-1)"
  type        = string
  default     = ""
}

# WAF Configuration
variable "waf_rate_limit" {
  description = "WAF rate limit per IP (requests per 5 minutes)"
  type        = number
  default     = 2000
}

# Bitcoin Testnet Configuration
variable "bitcoin_testnet_endpoint" {
  description = "Bitcoin testnet API endpoint"
  type        = string
  default     = "https://blockstream.info/testnet/api"
}

variable "bitcoin_private_key_encrypted" {
  description = "Encrypted Bitcoin private key for testnet operations"
  type        = string
  sensitive   = true
  default     = ""
}

# SNS Configuration for Alarms
variable "sns_alarm_topic_arn" {
  description = "SNS topic ARN for CloudWatch alarms"
  type        = string
  default     = ""
}

# Tags
variable "additional_tags" {
  description = "Additional tags to apply to all resources"
  type        = map(string)
  default     = {}
}