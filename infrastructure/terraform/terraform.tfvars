# Universal Stamps Protocol - EU Central 1 Configuration
# This file contains the development environment configuration

# AWS Configuration
aws_region   = "eu-central-1"
environment  = "development"
project_name = "usp"

# Network Configuration
availability_zones = ["eu-central-1a", "eu-central-1b"]
vpc_cidr           = "10.0.0.0/16"

# Database Configuration
db_name     = "usp_database"
db_username = "usp_user"
# Note: db_password should be provided via environment variable or -var flag

# Redis Configuration
redis_node_type            = "cache.t3.micro"
redis_num_cache_clusters   = 1
use_elasticache_serverless = false

# ECS Configuration
ecs_api_desired_count      = 1
ecs_api_min_capacity       = 1
ecs_api_max_capacity       = 3
ecs_frontend_desired_count = 1
ecs_frontend_min_capacity  = 1
ecs_frontend_max_capacity  = 2

# RDS Configuration
rds_instance_class        = "db.t3.micro"
rds_allocated_storage     = 20
rds_max_allocated_storage = 50

# Cost Management
monthly_budget_limit   = 100 # Development budget
enable_cost_monitoring = true
use_spot_instances     = true # Development only

# Monitoring Configuration
enable_monitoring  = true
log_retention_days = 7 # Reduced for development
enable_debug       = true
mock_bitcoin_calls = true # Use mocks in development

# Security
enable_deletion_protection = false # Development only
enable_encryption          = true

# Bitcoin Configuration (Development/Testnet)
bitcoin_network  = "regtest"
bitcoin_rpc_host = "localhost"
bitcoin_rpc_port = "18443"
bitcoin_rpc_user = "admin"
# Note: bitcoin_rpc_password should be provided via environment variable

# WAF Configuration
waf_rate_limit = 1000 # Lower limit for development

# Additional tags
additional_tags = {
  Owner      = "USP-Development-Team"
  CostCenter = "Engineering"
  Compliance = "GDPR-EU"
  DataCenter = "eu-central-1"
}