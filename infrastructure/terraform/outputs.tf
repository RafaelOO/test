# Universal Stamps Protocol Terraform Outputs

# VPC Outputs
output "vpc_id" {
  description = "ID of the VPC"
  value       = aws_vpc.main.id
}

output "vpc_cidr_block" {
  description = "CIDR block of the VPC"
  value       = aws_vpc.main.cidr_block
}

output "public_subnet_ids" {
  description = "IDs of the public subnets"
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "IDs of the private subnets"
  value       = aws_subnet.private[*].id
}

# Load Balancer Outputs
output "alb_dns_name" {
  description = "DNS name of the Application Load Balancer"
  value       = aws_lb.main.dns_name
}

output "alb_zone_id" {
  description = "Zone ID of the Application Load Balancer"
  value       = aws_lb.main.zone_id
}

output "alb_arn" {
  description = "ARN of the Application Load Balancer"
  value       = aws_lb.main.arn
}

# ECS Outputs
output "ecs_cluster_name" {
  description = "Name of the ECS cluster"
  value       = aws_ecs_cluster.main.name
}

output "ecs_cluster_arn" {
  description = "ARN of the ECS cluster"
  value       = aws_ecs_cluster.main.arn
}

output "ecs_task_execution_role_arn" {
  description = "ARN of the ECS task execution role"
  value       = aws_iam_role.ecs_task_execution_role.arn
}

output "ecs_task_role_arn" {
  description = "ARN of the ECS task role"
  value       = aws_iam_role.ecs_task_role.arn
}

# ECR Outputs
output "ecr_api_repository_url" {
  description = "URL of the API ECR repository"
  value       = aws_ecr_repository.api.repository_url
}

output "ecr_frontend_repository_url" {
  description = "URL of the Frontend ECR repository"
  value       = aws_ecr_repository.frontend.repository_url
}

# Database Outputs
output "rds_endpoint" {
  description = "RDS instance endpoint"
  value       = aws_db_instance.main.endpoint
}

output "rds_port" {
  description = "RDS instance port"
  value       = aws_db_instance.main.port
}

output "rds_database_name" {
  description = "RDS database name"
  value       = aws_db_instance.main.db_name
}

output "rds_username" {
  description = "RDS master username"
  value       = aws_db_instance.main.username
  sensitive   = true
}

# Redis outputs are defined in elasticache.tf

output "redis_reader_endpoint" {
  description = "Redis cluster reader endpoint"
  value       = aws_elasticache_replication_group.main.reader_endpoint_address
}

# Security Group Outputs
output "alb_security_group_id" {
  description = "ID of the ALB security group"
  value       = aws_security_group.alb.id
}

output "ecs_security_group_id" {
  description = "ID of the ECS security group"
  value       = aws_security_group.ecs.id
}

output "rds_security_group_id" {
  description = "ID of the RDS security group"
  value       = aws_security_group.rds.id
}

output "redis_security_group_id" {
  description = "ID of the Redis security group"
  value       = aws_security_group.redis.id
}

# S3 Outputs
output "s3_assets_bucket_name" {
  description = "Name of the S3 assets bucket"
  value       = aws_s3_bucket.assets.bucket
}

output "s3_assets_bucket_arn" {
  description = "ARN of the S3 assets bucket"
  value       = aws_s3_bucket.assets.arn
}

# CloudWatch Outputs
output "cloudwatch_log_group_name" {
  description = "Name of the CloudWatch log group"
  value       = aws_cloudwatch_log_group.ecs.name
}

# Target Group Outputs
output "api_target_group_arn" {
  description = "ARN of the API target group"
  value       = aws_lb_target_group.api.arn
}

output "frontend_target_group_arn" {
  description = "ARN of the frontend target group"
  value       = aws_lb_target_group.frontend.arn
}

# Environment URLs
output "application_url" {
  description = "Application URL"
  value       = var.ssl_certificate_arn != "" ? "https://${aws_lb.main.dns_name}" : "http://${aws_lb.main.dns_name}"
}

output "api_url" {
  description = "API URL"
  value       = var.ssl_certificate_arn != "" ? "https://${aws_lb.main.dns_name}/api" : "http://${aws_lb.main.dns_name}/api"
}

# Deployment Information
output "deployment_info" {
  description = "Deployment information"
  value = {
    environment       = var.environment
    region            = var.aws_region
    vpc_id            = aws_vpc.main.id
    cluster_name      = aws_ecs_cluster.main.name
    database_endpoint = aws_db_instance.main.endpoint
    redis_endpoint    = aws_elasticache_replication_group.main.primary_endpoint_address
    load_balancer_dns = aws_lb.main.dns_name
    application_url   = var.ssl_certificate_arn != "" ? "https://${aws_lb.main.dns_name}" : "http://${aws_lb.main.dns_name}"
  }
}

# Configuration for ECS Services
output "ecs_service_config" {
  description = "Configuration for ECS services"
  value = {
    cluster_name              = aws_ecs_cluster.main.name
    task_execution_role_arn   = aws_iam_role.ecs_task_execution_role.arn
    task_role_arn             = aws_iam_role.ecs_task_role.arn
    subnets                   = aws_subnet.private[*].id
    security_groups           = [aws_security_group.ecs.id]
    log_group                 = aws_cloudwatch_log_group.ecs.name
    api_target_group_arn      = aws_lb_target_group.api.arn
    frontend_target_group_arn = aws_lb_target_group.frontend.arn
  }
}

# Environment Variables for Applications
output "app_environment_variables" {
  description = "Environment variables for applications"
  value = {
    # Database
    POSTGRES_HOST = aws_db_instance.main.address
    POSTGRES_PORT = aws_db_instance.main.port
    POSTGRES_DB   = aws_db_instance.main.db_name
    POSTGRES_USER = aws_db_instance.main.username

    # Redis
    REDIS_HOST = aws_elasticache_replication_group.main.primary_endpoint_address
    REDIS_PORT = aws_elasticache_replication_group.main.port

    # AWS
    AWS_REGION = var.aws_region

    # Application
    NODE_ENV = var.environment

    # Bitcoin (placeholder - would be configured based on environment)
    BITCOIN_NETWORK  = var.bitcoin_network
    BITCOIN_RPC_HOST = var.bitcoin_rpc_host
    BITCOIN_RPC_PORT = var.bitcoin_rpc_port
    BITCOIN_RPC_USER = var.bitcoin_rpc_user
  }
  sensitive = true
}

# DNS Configuration (for Route53 setup)
output "dns_configuration" {
  description = "DNS configuration for Route53"
  value = {
    alb_dns_name = aws_lb.main.dns_name
    alb_zone_id  = aws_lb.main.zone_id
    ssl_cert_arn = var.ssl_certificate_arn
  }
}

# Monitoring Configuration
output "monitoring_configuration" {
  description = "Monitoring configuration"
  value = {
    log_group_name    = aws_cloudwatch_log_group.ecs.name
    cluster_name      = aws_ecs_cluster.main.name
    rds_instance_id   = aws_db_instance.main.identifier
    redis_cluster_id  = aws_elasticache_replication_group.main.id
    load_balancer_arn = aws_lb.main.arn_suffix
  }
}
# Cognito Outputs
output "cognito_user_pool_id" {
  description = "ID of the Cognito User Pool"
  value       = aws_cognito_user_pool.usp_users.id
}

output "cognito_user_pool_arn" {
  description = "ARN of the Cognito User Pool"
  value       = aws_cognito_user_pool.usp_users.arn
}

output "cognito_user_pool_endpoint" {
  description = "Endpoint of the Cognito User Pool"
  value       = aws_cognito_user_pool.usp_users.endpoint
}

output "cognito_web_client_id" {
  description = "ID of the Cognito User Pool Web Client"
  value       = aws_cognito_user_pool_client.usp_web_client.id
}

output "cognito_api_client_id" {
  description = "ID of the Cognito User Pool API Client"
  value       = aws_cognito_user_pool_client.usp_api_client.id
}

output "cognito_api_client_secret" {
  description = "Secret of the Cognito User Pool API Client"
  value       = aws_cognito_user_pool_client.usp_api_client.client_secret
  sensitive   = true
}

output "cognito_domain" {
  description = "Cognito User Pool Domain"
  value       = aws_cognito_user_pool_domain.usp_domain.domain
}

output "cognito_domain_cloudfront" {
  description = "Cognito User Pool CloudFront Domain"
  value       = aws_cognito_user_pool_domain.usp_domain.cloudfront_distribution_arn
}

output "cognito_identity_pool_id" {
  description = "ID of the Cognito Identity Pool"
  value       = aws_cognito_identity_pool.usp_identity_pool.id
}

# Cognito Authentication URLs
output "cognito_authentication_urls" {
  description = "Cognito authentication URLs"
  value = {
    hosted_ui_url = "https://${aws_cognito_user_pool_domain.usp_domain.domain}.auth.${var.aws_region}.amazoncognito.com"
    login_url     = "https://${aws_cognito_user_pool_domain.usp_domain.domain}.auth.${var.aws_region}.amazoncognito.com/login"
    logout_url    = "https://${aws_cognito_user_pool_domain.usp_domain.domain}.auth.${var.aws_region}.amazoncognito.com/logout"
    signup_url    = "https://${aws_cognito_user_pool_domain.usp_domain.domain}.auth.${var.aws_region}.amazoncognito.com/signup"
  }
}

# Complete Cognito Configuration for Applications
output "cognito_config" {
  description = "Complete Cognito configuration for applications"
  value = {
    user_pool_id     = aws_cognito_user_pool.usp_users.id
    web_client_id    = aws_cognito_user_pool_client.usp_web_client.id
    identity_pool_id = aws_cognito_identity_pool.usp_identity_pool.id
    region           = var.aws_region
    domain           = aws_cognito_user_pool_domain.usp_domain.domain
    hosted_ui_url    = "https://${aws_cognito_user_pool_domain.usp_domain.domain}.auth.${var.aws_region}.amazoncognito.com"
  }
}
