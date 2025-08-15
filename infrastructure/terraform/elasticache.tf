# AWS ElastiCache Serverless Redis Configuration
# Provides automatic scaling and high availability

resource "aws_elasticache_serverless_cache" "usp_redis" {
  count = var.use_elasticache_serverless ? 1 : 0

  name        = "${var.project_name}-${var.environment}-redis-serverless"
  engine      = "redis"
  description = "Serverless Redis for USP rate limiting and caching"

  # Automatic scaling configuration
  cache_usage_limits {
    data_storage {
      unit    = "GB"
      maximum = var.redis_max_storage_gb
    }
    ecpu_per_second {
      maximum = var.redis_max_ecpu
    }
  }

  # High availability across AZs
  subnet_ids = aws_subnet.private[*].id

  # Security configuration
  security_group_ids = [aws_security_group.redis.id]

  # Encryption at rest
  # kms_key_id = aws_kms_key.usp_encryption.arn  # KMS key not defined yet

  # Daily backups with 7-day retention
  daily_snapshot_time      = "03:00"
  snapshot_retention_limit = 7

  # Access configuration
  user_group_id = aws_elasticache_user_group.usp_redis_users[0].id

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-serverless"
    Environment = var.environment
    Project     = var.project_name
    ManagedBy   = "Terraform"
    Purpose     = "RateLimiting-Caching"
  }
}

# Alternative: Standard ElastiCache Cluster (for predictable workloads)
resource "aws_elasticache_replication_group" "usp_redis_cluster" {
  count = var.use_elasticache_serverless ? 0 : 1

  replication_group_id = "${var.project_name}-${var.environment}-redis"
  description          = "Redis cluster for USP"
  engine               = "redis"
  node_type            = var.redis_node_type
  port                 = 6379
  parameter_group_name = aws_elasticache_parameter_group.redis.name
  subnet_group_name    = aws_elasticache_subnet_group.redis.name
  security_group_ids   = [aws_security_group.redis.id]

  # High availability
  multi_az_enabled           = var.environment == "production"
  automatic_failover_enabled = var.environment == "production"
  num_cache_clusters         = var.environment == "production" ? 2 : 1

  # Encryption
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                 = random_password.redis_auth_token.result
  # kms_key_id                 = aws_kms_key.usp_encryption.arn  # KMS key not defined yet

  # Backups
  snapshot_retention_limit = var.environment == "production" ? 7 : 1
  snapshot_window          = "03:00-05:00"
  maintenance_window       = "sun:05:00-sun:07:00"

  # Auto minor version upgrade
  auto_minor_version_upgrade = true

  # Notifications
  # notification_topic_arn = aws_sns_topic.alerts.arn  # SNS topic not defined yet

  # Logging
  log_delivery_configuration {
    destination      = aws_cloudwatch_log_group.redis_slow_log.name
    destination_type = "cloudwatch-logs"
    log_format       = "json"
    log_type         = "slow-log"
  }

  log_delivery_configuration {
    destination      = aws_cloudwatch_log_group.redis_engine_log.name
    destination_type = "cloudwatch-logs"
    log_format       = "json"
    log_type         = "engine-log"
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-cluster"
    Environment = var.environment
    Project     = var.project_name
    ManagedBy   = "Terraform"
  }
}

# ElastiCache Subnet Group
resource "aws_elasticache_subnet_group" "redis" {
  name       = "${var.project_name}-${var.environment}-redis-subnet"
  subnet_ids = aws_subnet.private[*].id

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-subnet"
    Environment = var.environment
  }
}

# ElastiCache Parameter Group
resource "aws_elasticache_parameter_group" "redis" {
  family = "redis7"
  name   = "${var.project_name}-${var.environment}-redis-params"

  # Performance optimizations
  parameter {
    name  = "maxmemory-policy"
    value = "allkeys-lru"
  }

  parameter {
    name  = "timeout"
    value = "300"
  }

  parameter {
    name  = "tcp-keepalive"
    value = "300"
  }

  parameter {
    name  = "tcp-backlog"
    value = "511"
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-params"
    Environment = var.environment
  }
}

# Security Group for Redis
resource "aws_security_group" "redis" {
  name        = "${var.project_name}-${var.environment}-redis-sg"
  description = "Security group for ElastiCache Redis"
  vpc_id      = aws_vpc.main.id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.ecs.id]
    description     = "Allow Redis access from ECS tasks"
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "Allow all outbound traffic"
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-sg"
    Environment = var.environment
  }
}

# CloudWatch Log Groups for Redis
resource "aws_cloudwatch_log_group" "redis_slow_log" {
  name              = "/aws/elasticache/${var.project_name}-${var.environment}/redis/slow-log"
  retention_in_days = 7

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-slow-log"
    Environment = var.environment
  }
}

resource "aws_cloudwatch_log_group" "redis_engine_log" {
  name              = "/aws/elasticache/${var.project_name}-${var.environment}/redis/engine-log"
  retention_in_days = 7

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-engine-log"
    Environment = var.environment
  }
}

# Redis Auth Token (for non-serverless)
resource "random_password" "redis_auth_token" {
  length  = 32
  special = true
}

# Store Redis auth token in Secrets Manager
resource "aws_secretsmanager_secret" "redis_auth" {
  name = "${var.project_name}-${var.environment}-redis-auth"

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-auth"
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "redis_auth" {
  secret_id = aws_secretsmanager_secret.redis_auth.id
  secret_string = jsonencode({
    auth_token = random_password.redis_auth_token.result
    endpoint   = var.use_elasticache_serverless ? aws_elasticache_serverless_cache.usp_redis[0].endpoint[0].address : aws_elasticache_replication_group.usp_redis_cluster[0].primary_endpoint_address
  })
}

# ElastiCache User and User Group (for Serverless)
resource "aws_elasticache_user" "default" {
  count = var.use_elasticache_serverless ? 1 : 0

  user_id       = "${var.project_name}-${var.environment}-default-user"
  user_name     = "default"
  access_string = "on ~* &* +@all"
  engine        = "REDIS"

  authentication_mode {
    type      = "password"
    passwords = [random_password.redis_auth_token.result]
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-default-user"
    Environment = var.environment
  }
}

resource "aws_elasticache_user_group" "usp_redis_users" {
  count = var.use_elasticache_serverless ? 1 : 0

  user_group_id = "${var.project_name}-${var.environment}-redis-users"
  engine        = "REDIS"
  user_ids      = [aws_elasticache_user.default[0].user_id]

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-users"
    Environment = var.environment
  }
}

# CloudWatch Alarms for Redis
resource "aws_cloudwatch_metric_alarm" "redis_cpu" {
  count = var.use_elasticache_serverless ? 0 : 1

  alarm_name          = "${var.project_name}-${var.environment}-redis-cpu"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ElastiCache"
  period              = "300"
  statistic           = "Average"
  threshold           = "75"
  alarm_description   = "Redis cluster CPU utilization"
  # alarm_actions       = [aws_sns_topic.alerts.arn]  # SNS topic not defined yet

  dimensions = {
    CacheClusterId = aws_elasticache_replication_group.usp_redis_cluster[0].id
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-cpu-alarm"
    Environment = var.environment
  }
}

resource "aws_cloudwatch_metric_alarm" "redis_memory" {
  count = var.use_elasticache_serverless ? 0 : 1

  alarm_name          = "${var.project_name}-${var.environment}-redis-memory"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "DatabaseMemoryUsagePercentage"
  namespace           = "AWS/ElastiCache"
  period              = "300"
  statistic           = "Average"
  threshold           = "80"
  alarm_description   = "Redis cluster memory usage"
  # alarm_actions       = [aws_sns_topic.alerts.arn]  # SNS topic not defined yet

  dimensions = {
    CacheClusterId = aws_elasticache_replication_group.usp_redis_cluster[0].id
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-redis-memory-alarm"
    Environment = var.environment
  }
}

# Output the Redis endpoint
output "redis_endpoint" {
  value = var.use_elasticache_serverless ? aws_elasticache_serverless_cache.usp_redis[0].endpoint[0].address : aws_elasticache_replication_group.usp_redis_cluster[0].primary_endpoint_address

  description = "Redis endpoint for application configuration"
}

output "redis_auth_secret_arn" {
  value       = aws_secretsmanager_secret.redis_auth.arn
  description = "ARN of the secret containing Redis auth token"
}