# Production Environment Enhancements for Universal Stamps Protocol
# This file contains production-specific configurations to ensure
# high availability, security, and performance

# ========================================
# RDS Multi-AZ Configuration Enhancement
# ========================================
# Note: This enhances the existing RDS instance in main.tf
# Apply by adding multi_az = true to the aws_db_instance.main resource

locals {
  # Production-specific settings
  is_production = var.environment == "production"
  
  # Production database configuration
  production_db_config = {
    multi_az                    = true
    backup_retention_period     = 30
    preferred_backup_window     = "03:00-04:00"
    preferred_maintenance_window = "sun:04:00-sun:05:00"
    deletion_protection         = true
    auto_minor_version_upgrade  = false
    monitoring_interval         = 60
    performance_insights_enabled = true
    performance_insights_retention_period = 7
  }
  
  # Production ECS configuration
  production_ecs_config = {
    api_cpu           = 1024  # 1 vCPU
    api_memory        = 2048  # 2 GB
    api_desired_count = 3
    api_min_capacity  = 2
    api_max_capacity  = 20
    
    frontend_cpu           = 512   # 0.5 vCPU
    frontend_memory        = 1024  # 1 GB
    frontend_desired_count = 3
    frontend_min_capacity  = 2
    frontend_max_capacity  = 10
  }
  
  # Production Redis configuration
  production_redis_config = {
    node_type                  = "cache.r6g.large"
    num_cache_clusters         = 2  # For Multi-AZ
    automatic_failover_enabled = true
    multi_az_enabled          = true
    snapshot_retention_limit   = 5
    snapshot_window           = "02:00-03:00"
  }
}

# ========================================
# AWS Secrets Manager Configuration
# ========================================
resource "aws_secretsmanager_secret" "db_credentials" {
  name_prefix = "${var.project_name}-${var.environment}-db-credentials-"
  description = "Database credentials for USP ${var.environment} environment"
  
  rotation_rules {
    automatically_after_days = local.is_production ? 30 : 90
  }
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-db-credentials"
    Environment = var.environment
    Rotation    = "Enabled"
  }
}

resource "aws_secretsmanager_secret_version" "db_credentials" {
  secret_id = aws_secretsmanager_secret.db_credentials.id
  secret_string = jsonencode({
    username = var.db_username
    password = var.db_password
    engine   = "postgres"
    host     = aws_db_instance.main.address
    port     = aws_db_instance.main.port
    dbname   = aws_db_instance.main.db_name
  })
}

resource "aws_secretsmanager_secret" "jwt_secret" {
  name_prefix = "${var.project_name}-${var.environment}-jwt-secret-"
  description = "JWT signing secret for USP ${var.environment} environment"
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-jwt-secret"
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "jwt_secret" {
  secret_id     = aws_secretsmanager_secret.jwt_secret.id
  secret_string = var.jwt_secret
}

resource "aws_secretsmanager_secret" "oauth_credentials" {
  name_prefix = "${var.project_name}-${var.environment}-oauth-"
  description = "OAuth credentials for USP ${var.environment} environment"
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-oauth-credentials"
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "oauth_credentials" {
  secret_id = aws_secretsmanager_secret.oauth_credentials.id
  secret_string = jsonencode({
    google = {
      client_id     = var.google_oauth_client_id
      client_secret = var.google_oauth_client_secret
    }
    github = {
      client_id     = var.github_oauth_client_id
      client_secret = var.github_oauth_client_secret
    }
  })
}

resource "aws_secretsmanager_secret" "redis_auth" {
  name_prefix = "${var.project_name}-${var.environment}-redis-auth-"
  description = "Redis authentication token for USP ${var.environment} environment"
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-auth"
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "redis_auth" {
  secret_id     = aws_secretsmanager_secret.redis_auth.id
  secret_string = var.redis_auth_token != "" ? var.redis_auth_token : random_password.redis_auth_token.result
}

resource "random_password" "redis_auth_token" {
  length  = 32
  special = true
}

# ========================================
# CloudFront Distribution
# ========================================
resource "aws_cloudfront_distribution" "main" {
  enabled             = true
  is_ipv6_enabled    = true
  comment            = "USP ${var.environment} CloudFront Distribution"
  default_root_object = "index.html"
  price_class        = local.is_production ? "PriceClass_All" : "PriceClass_100"
  
  aliases = local.is_production ? [
    "app.universalstamps.com",
    "api.universalstamps.com"
  ] : []
  
  origin {
    domain_name = aws_lb.main.dns_name
    origin_id   = "ALB-${aws_lb.main.id}"
    
    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }
  
  # Cache behavior for API
  ordered_cache_behavior {
    path_pattern     = "/api/*"
    allowed_methods  = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods   = ["GET", "HEAD", "OPTIONS"]
    target_origin_id = "ALB-${aws_lb.main.id}"
    
    forwarded_values {
      query_string = true
      headers      = ["Authorization", "Origin", "Accept", "Content-Type"]
      
      cookies {
        forward = "all"
      }
    }
    
    viewer_protocol_policy = "redirect-to-https"
    min_ttl                = 0
    default_ttl            = 0
    max_ttl                = 0
  }
  
  # Default cache behavior for frontend
  default_cache_behavior {
    allowed_methods  = ["GET", "HEAD", "OPTIONS"]
    cached_methods   = ["GET", "HEAD", "OPTIONS"]
    target_origin_id = "ALB-${aws_lb.main.id}"
    
    forwarded_values {
      query_string = false
      
      cookies {
        forward = "none"
      }
    }
    
    viewer_protocol_policy = "redirect-to-https"
    min_ttl                = 0
    default_ttl            = 3600
    max_ttl                = 86400
  }
  
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
  
  viewer_certificate {
    cloudfront_default_certificate = !local.is_production
    acm_certificate_arn            = local.is_production ? var.ssl_certificate_arn : null
    minimum_protocol_version       = "TLSv1.2_2021"
    ssl_support_method            = local.is_production ? "sni-only" : null
  }
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-cloudfront"
    Environment = var.environment
  }
}

# ========================================
# WAF for CloudFront (Production Only)
# ========================================
resource "aws_wafv2_web_acl" "cloudfront" {
  count = local.is_production ? 1 : 0
  
  name  = "${var.project_name}-${var.environment}-waf"
  scope = "CLOUDFRONT"
  
  default_action {
    allow {}
  }
  
  # Rate limiting rule
  rule {
    name     = "RateLimitRule"
    priority = 1
    
    action {
      block {}
    }
    
    statement {
      rate_based_statement {
        limit              = 2000
        aggregate_key_type = "IP"
      }
    }
    
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name               = "RateLimitRule"
      sampled_requests_enabled  = true
    }
  }
  
  # AWS Managed Rule - Core Rule Set
  rule {
    name     = "AWSManagedRulesCommonRuleSet"
    priority = 2
    
    override_action {
      none {}
    }
    
    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }
    
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name               = "AWSManagedRulesCommonRuleSetMetric"
      sampled_requests_enabled  = true
    }
  }
  
  # AWS Managed Rule - Known Bad Inputs
  rule {
    name     = "AWSManagedRulesKnownBadInputsRuleSet"
    priority = 3
    
    override_action {
      none {}
    }
    
    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesKnownBadInputsRuleSet"
        vendor_name = "AWS"
      }
    }
    
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name               = "AWSManagedRulesKnownBadInputsRuleSetMetric"
      sampled_requests_enabled  = true
    }
  }
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-waf"
    Environment = var.environment
  }
  
  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name               = "${var.project_name}-${var.environment}-waf"
    sampled_requests_enabled  = true
  }
}

# ========================================
# Auto Scaling Configuration for ECS
# ========================================
resource "aws_appautoscaling_target" "api_ecs_target" {
  max_capacity       = local.is_production ? local.production_ecs_config.api_max_capacity : var.ecs_api_max_capacity
  min_capacity       = local.is_production ? local.production_ecs_config.api_min_capacity : var.ecs_api_min_capacity
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.api.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

resource "aws_appautoscaling_policy" "api_cpu_scaling" {
  name               = "${var.project_name}-${var.environment}-api-cpu-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.api_ecs_target.resource_id
  scalable_dimension = aws_appautoscaling_target.api_ecs_target.scalable_dimension
  service_namespace  = aws_appautoscaling_target.api_ecs_target.service_namespace
  
  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
    
    target_value       = 70.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

resource "aws_appautoscaling_policy" "api_memory_scaling" {
  name               = "${var.project_name}-${var.environment}-api-memory-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.api_ecs_target.resource_id
  scalable_dimension = aws_appautoscaling_target.api_ecs_target.scalable_dimension
  service_namespace  = aws_appautoscaling_target.api_ecs_target.service_namespace
  
  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageMemoryUtilization"
    }
    
    target_value       = 80.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# Frontend Auto Scaling
resource "aws_appautoscaling_target" "frontend_ecs_target" {
  max_capacity       = local.is_production ? local.production_ecs_config.frontend_max_capacity : var.ecs_frontend_max_capacity
  min_capacity       = local.is_production ? local.production_ecs_config.frontend_min_capacity : var.ecs_frontend_min_capacity
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.frontend.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

resource "aws_appautoscaling_policy" "frontend_cpu_scaling" {
  name               = "${var.project_name}-${var.environment}-frontend-cpu-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.frontend_ecs_target.resource_id
  scalable_dimension = aws_appautoscaling_target.frontend_ecs_target.scalable_dimension
  service_namespace  = aws_appautoscaling_target.frontend_ecs_target.service_namespace
  
  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
    
    target_value       = 70.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# ========================================
# Enhanced CloudWatch Dashboards
# ========================================
resource "aws_cloudwatch_dashboard" "production_overview" {
  count = local.is_production ? 1 : 0
  
  dashboard_name = "${var.project_name}-production-overview"
  
  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric"
        properties = {
          metrics = [
            ["AWS/ApplicationELB", "TargetResponseTime", { stat = "Average" }],
            [".", "RequestCount", { stat = "Sum" }],
            [".", "HTTPCode_Target_2XX_Count", { stat = "Sum" }],
            [".", "HTTPCode_Target_4XX_Count", { stat = "Sum" }],
            [".", "HTTPCode_Target_5XX_Count", { stat = "Sum" }]
          ]
          period = 300
          stat   = "Average"
          region = var.aws_region
          title  = "Load Balancer Metrics"
        }
      },
      {
        type = "metric"
        properties = {
          metrics = [
            ["AWS/ECS", "CPUUtilization", { dimensions = { ServiceName = aws_ecs_service.api.name, ClusterName = aws_ecs_cluster.main.name }}],
            [".", "MemoryUtilization", { dimensions = { ServiceName = aws_ecs_service.api.name, ClusterName = aws_ecs_cluster.main.name }}]
          ]
          period = 300
          stat   = "Average"
          region = var.aws_region
          title  = "API Service Metrics"
        }
      },
      {
        type = "metric"
        properties = {
          metrics = [
            ["AWS/RDS", "CPUUtilization", { dimensions = { DBInstanceIdentifier = aws_db_instance.main.id }}],
            [".", "DatabaseConnections", { dimensions = { DBInstanceIdentifier = aws_db_instance.main.id }}],
            [".", "ReadLatency", { dimensions = { DBInstanceIdentifier = aws_db_instance.main.id }}],
            [".", "WriteLatency", { dimensions = { DBInstanceIdentifier = aws_db_instance.main.id }}]
          ]
          period = 300
          stat   = "Average"
          region = var.aws_region
          title  = "Database Metrics"
        }
      },
      {
        type = "metric"
        properties = {
          metrics = [
            ["AWS/ElastiCache", "CPUUtilization", { dimensions = { ReplicationGroupId = aws_elasticache_replication_group.main.id }}],
            [".", "DatabaseMemoryUsagePercentage", { dimensions = { ReplicationGroupId = aws_elasticache_replication_group.main.id }}],
            [".", "NetworkBytesIn", { dimensions = { ReplicationGroupId = aws_elasticache_replication_group.main.id }}],
            [".", "NetworkBytesOut", { dimensions = { ReplicationGroupId = aws_elasticache_replication_group.main.id }}]
          ]
          period = 300
          stat   = "Average"
          region = var.aws_region
          title  = "Redis Cache Metrics"
        }
      }
    ]
  })
}

# ========================================
# Backup Configuration
# ========================================
resource "aws_backup_plan" "main" {
  count = local.is_production ? 1 : 0
  
  name = "${var.project_name}-${var.environment}-backup-plan"
  
  rule {
    rule_name         = "daily_backups"
    target_vault_name = aws_backup_vault.main[0].name
    schedule          = "cron(0 2 * * ? *)"  # Daily at 2 AM UTC
    
    lifecycle {
      delete_after = 30  # Keep daily backups for 30 days
    }
    
    recovery_point_tags = {
      Environment = var.environment
      Type        = "Daily"
    }
  }
  
  rule {
    rule_name         = "weekly_backups"
    target_vault_name = aws_backup_vault.main[0].name
    schedule          = "cron(0 3 ? * 1 *)"  # Weekly on Monday at 3 AM UTC
    
    lifecycle {
      delete_after = 90  # Keep weekly backups for 90 days
    }
    
    recovery_point_tags = {
      Environment = var.environment
      Type        = "Weekly"
    }
  }
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-backup-plan"
    Environment = var.environment
  }
}

resource "aws_backup_vault" "main" {
  count = local.is_production ? 1 : 0
  
  name = "${var.project_name}-${var.environment}-backup-vault"
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-backup-vault"
    Environment = var.environment
  }
}

resource "aws_backup_selection" "main" {
  count = local.is_production ? 1 : 0
  
  iam_role_arn = aws_iam_role.backup[0].arn
  name         = "${var.project_name}-${var.environment}-backup-selection"
  plan_id      = aws_backup_plan.main[0].id
  
  resources = [
    aws_db_instance.main.arn,
    aws_elasticache_replication_group.main.arn
  ]
  
  tags = {
    Name        = "${var.project_name}-${var.environment}-backup-selection"
    Environment = var.environment
  }
}

resource "aws_iam_role" "backup" {
  count = local.is_production ? 1 : 0
  
  name = "${var.project_name}-${var.environment}-backup-role"
  
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "backup.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "backup" {
  count = local.is_production ? 1 : 0
  
  role       = aws_iam_role.backup[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup"
}

# ========================================
# Output Production Configuration
# ========================================
output "production_enhancements" {
  value = local.is_production ? {
    secrets_manager = {
      db_credentials_arn = aws_secretsmanager_secret.db_credentials.arn
      jwt_secret_arn     = aws_secretsmanager_secret.jwt_secret.arn
      oauth_credentials_arn = aws_secretsmanager_secret.oauth_credentials.arn
      redis_auth_arn     = aws_secretsmanager_secret.redis_auth.arn
    }
    cloudfront = {
      distribution_id = aws_cloudfront_distribution.main.id
      domain_name     = aws_cloudfront_distribution.main.domain_name
    }
    waf = local.is_production ? {
      web_acl_id = aws_wafv2_web_acl.cloudfront[0].id
    } : null
    backup = local.is_production ? {
      backup_plan_id = aws_backup_plan.main[0].id
      backup_vault_name = aws_backup_vault.main[0].name
    } : null
    auto_scaling = {
      api_target_id = aws_appautoscaling_target.api_ecs_target.id
      frontend_target_id = aws_appautoscaling_target.frontend_ecs_target.id
    }
  } : null
  
  description = "Production environment enhancement resources"
}