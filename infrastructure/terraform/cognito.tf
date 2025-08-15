# AWS Cognito User Pool Configuration for Universal Stamps Protocol
# USP-101: Configure AWS Cognito User Pool for authentication system

# Random password generator for Cognito domain prefix
resource "random_id" "cognito_domain_suffix" {
  byte_length = 4
}

# AWS Cognito User Pool
resource "aws_cognito_user_pool" "usp_users" {
  name = "${var.project_name}-${var.environment}-users"

  # User Pool Settings (Requirement 4.1.1)
  alias_attributes         = ["email"]
  auto_verified_attributes = ["email"]

  # Password Policy (Requirement 3.1)
  password_policy {
    minimum_length                   = 12
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 7
  }

  # Email Configuration
  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
    # For production, consider using SES:
    # email_sending_account = "DEVELOPER"
    # source_arn           = aws_ses_domain_identity.main.arn
  }

  # MFA Configuration
  mfa_configuration = "OPTIONAL"

  software_token_mfa_configuration {
    enabled = true
  }

  # SMS MFA Configuration (optional)
  sms_configuration {
    external_id    = "${var.project_name}-${var.environment}-cognito-sms"
    sns_caller_arn = aws_iam_role.cognito_sms_role.arn
  }

  # User Pool Custom Attributes
  schema {
    name                     = "role"
    attribute_data_type      = "String"
    mutable                  = false
    required                 = false
    developer_only_attribute = false

    string_attribute_constraints {
      min_length = 1
      max_length = 50
    }
  }

  schema {
    name                     = "plan"
    attribute_data_type      = "String"
    mutable                  = true
    required                 = false
    developer_only_attribute = false

    string_attribute_constraints {
      min_length = 1
      max_length = 50
    }
  }

  schema {
    name                     = "bitcoin_address"
    attribute_data_type      = "String"
    mutable                  = true
    required                 = false
    developer_only_attribute = false

    string_attribute_constraints {
      min_length = 26
      max_length = 62
    }
  }

  # Account Recovery Settings
  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }

    recovery_mechanism {
      name     = "verified_phone_number"
      priority = 2
    }
  }

  # Admin Create User Configuration
  admin_create_user_config {
    allow_admin_create_user_only = false

    invite_message_template {
      email_message = "Welcome to Universal Stamps Protocol! Your username is {username} and temporary password is {####}. Please log in and change your password."
      email_subject = "Welcome to Universal Stamps Protocol"
      sms_message   = "Your Universal Stamps Protocol username is {username} and temporary password is {####}"
    }
  }

  # Email Verification Message Template
  verification_message_template {
    default_email_option  = "CONFIRM_WITH_LINK"
    email_message_by_link = "Welcome to Universal Stamps Protocol! Please click the link below to verify your email address: {##Click Here##}"
    email_subject_by_link = "Universal Stamps Protocol - Verify your email"
  }

  # Device Configuration
  device_configuration {
    challenge_required_on_new_device      = true
    device_only_remembered_on_user_prompt = false
  }

  # User Pool Add-Ons
  user_pool_add_ons {
    advanced_security_mode = var.environment == "production" ? "ENFORCED" : "AUDIT"
  }

  # Lambda Triggers (for future customization)
  lambda_config {
    # pre_sign_up    = aws_lambda_function.pre_signup.arn
    # post_confirmation = aws_lambda_function.post_confirmation.arn
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-user-pool"
    Environment = var.environment
    Project     = "Universal Stamps Protocol"
    Component   = "Authentication"
    ManagedBy   = "Terraform"
  }
}

# User Pool Client for Web Application
resource "aws_cognito_user_pool_client" "usp_web_client" {
  name         = "${var.project_name}-${var.environment}-web-client"
  user_pool_id = aws_cognito_user_pool.usp_users.id

  # Client Settings
  generate_secret                               = false # False for public clients (frontend)
  prevent_user_existence_errors                 = "ENABLED"
  enable_token_revocation                       = true
  enable_propagate_additional_user_context_data = false

  # Token Validity (in hours/days/minutes)
  id_token_validity      = 60 # 1 hour
  access_token_validity  = 60 # 1 hour  
  refresh_token_validity = 30 # 30 days

  token_validity_units {
    id_token      = "minutes"
    access_token  = "minutes"
    refresh_token = "days"
  }

  # OAuth Configuration
  allowed_oauth_flows                  = ["code", "implicit"]
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_scopes                 = ["email", "openid", "profile", "aws.cognito.signin.user.admin"]

  # Callback URLs for different environments
  callback_urls = var.environment == "production" ? [
    "https://app.universalstamps.io/callback",
    "https://www.universalstamps.io/callback"
    ] : [
    "http://localhost:3000/callback",
    "https://${var.project_name}-${var.environment}-frontend.amazonaws.com/callback",
    "https://staging.universalstamps.io/callback"
  ]

  # Logout URLs
  logout_urls = var.environment == "production" ? [
    "https://app.universalstamps.io/logout",
    "https://www.universalstamps.io/logout"
    ] : [
    "http://localhost:3000/logout",
    "https://${var.project_name}-${var.environment}-frontend.amazonaws.com/logout",
    "https://staging.universalstamps.io/logout"
  ]

  # Supported Identity Providers
  supported_identity_providers = ["COGNITO"]

  # Explicit Auth Flows
  explicit_auth_flows = [
    "ALLOW_ADMIN_USER_PASSWORD_AUTH",
    "ALLOW_CUSTOM_AUTH",
    "ALLOW_USER_PASSWORD_AUTH",
    "ALLOW_USER_SRP_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH"
  ]

  # Read and Write Attributes
  read_attributes = [
    "email",
    "email_verified",
    "family_name",
    "given_name",
    "custom:role",
    "custom:plan",
    "custom:bitcoin_address"
  ]

  write_attributes = [
    "email",
    "family_name",
    "given_name",
    "custom:plan",
    "custom:bitcoin_address"
  ]
}

# User Pool Client for API/Backend
resource "aws_cognito_user_pool_client" "usp_api_client" {
  name         = "${var.project_name}-${var.environment}-api-client"
  user_pool_id = aws_cognito_user_pool.usp_users.id

  # Client Settings for backend services
  generate_secret                               = true # True for confidential clients
  prevent_user_existence_errors                 = "ENABLED"
  enable_token_revocation                       = true
  enable_propagate_additional_user_context_data = false

  # Token Validity
  id_token_validity      = 60 # 1 hour
  access_token_validity  = 60 # 1 hour  
  refresh_token_validity = 30 # 30 days

  token_validity_units {
    id_token      = "minutes"
    access_token  = "minutes"
    refresh_token = "days"
  }

  # OAuth Configuration for server-to-server
  # Client credentials flow requires custom scopes, not aws.cognito.* scopes
  # Disabling OAuth for now, use explicit auth flows instead
  allowed_oauth_flows                  = []
  allowed_oauth_flows_user_pool_client = false

  # Auth flows for API client
  explicit_auth_flows = [
    "ALLOW_ADMIN_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH"
  ]
}

# User Pool Domain
resource "aws_cognito_user_pool_domain" "usp_domain" {
  domain       = "${var.project_name}-${var.environment}-auth-${random_id.cognito_domain_suffix.hex}"
  user_pool_id = aws_cognito_user_pool.usp_users.id

  # For custom domain (production):
  # certificate_arn = var.cognito_custom_domain_certificate_arn
}

# IAM Role for SMS MFA
resource "aws_iam_role" "cognito_sms_role" {
  name = "${var.project_name}-${var.environment}-cognito-sms-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "cognito-idp.amazonaws.com"
        }
        Condition = {
          StringEquals = {
            "sts:ExternalId" = "${var.project_name}-${var.environment}-cognito-sms"
          }
        }
      }
    ]
  })

  tags = {
    Name = "${var.project_name}-${var.environment}-cognito-sms-role"
  }
}

# IAM Policy for SMS sending
resource "aws_iam_role_policy" "cognito_sms_policy" {
  name = "${var.project_name}-${var.environment}-cognito-sms-policy"
  role = aws_iam_role.cognito_sms_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "sns:Publish"
        ]
        Resource = "*"
      }
    ]
  })
}

# Identity Pool for unauthenticated access (optional)
resource "aws_cognito_identity_pool" "usp_identity_pool" {
  identity_pool_name               = "${var.project_name}_${var.environment}_identity_pool"
  allow_unauthenticated_identities = false
  allow_classic_flow               = false

  cognito_identity_providers {
    client_id               = aws_cognito_user_pool_client.usp_web_client.id
    provider_name           = aws_cognito_user_pool.usp_users.endpoint
    server_side_token_check = false
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-identity-pool"
  }
}

# IAM Roles for Identity Pool
resource "aws_iam_role" "authenticated_role" {
  name = "${var.project_name}-${var.environment}-cognito-authenticated-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Federated = "cognito-identity.amazonaws.com"
        }
        Action = "sts:AssumeRoleWithWebIdentity"
        Condition = {
          StringEquals = {
            "cognito-identity.amazonaws.com:aud" = aws_cognito_identity_pool.usp_identity_pool.id
          }
          "ForAnyValue:StringLike" = {
            "cognito-identity.amazonaws.com:amr" = "authenticated"
          }
        }
      }
    ]
  })
}

# IAM Policy for authenticated users
resource "aws_iam_role_policy" "authenticated_policy" {
  name = "${var.project_name}-${var.environment}-cognito-authenticated-policy"
  role = aws_iam_role.authenticated_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject"
        ]
        Resource = [
          "${aws_s3_bucket.assets.arn}/private/$${cognito-identity.amazonaws.com:sub}/*"
        ]
      },
      {
        Effect = "Allow"
        Action = [
          "execute-api:Invoke"
        ]
        Resource = [
          "arn:aws:execute-api:${var.aws_region}:*:*/*/api/*"
        ]
      }
    ]
  })
}

# Attach Identity Pool roles
resource "aws_cognito_identity_pool_roles_attachment" "main" {
  identity_pool_id = aws_cognito_identity_pool.usp_identity_pool.id

  roles = {
    "authenticated" = aws_iam_role.authenticated_role.arn
  }

  role_mapping {
    identity_provider         = "${aws_cognito_user_pool.usp_users.endpoint}:${aws_cognito_user_pool_client.usp_web_client.id}"
    ambiguous_role_resolution = "AuthenticatedRole"
    type                      = "Token"
  }
}

# CloudWatch Log Group for Cognito
resource "aws_cloudwatch_log_group" "cognito_logs" {
  name              = "/aws/cognito/${var.project_name}-${var.environment}"
  retention_in_days = var.log_retention_days

  tags = {
    Name = "${var.project_name}-${var.environment}-cognito-logs"
  }
}

# CloudWatch Alarms for Cognito
resource "aws_cloudwatch_metric_alarm" "cognito_sign_in_errors" {
  alarm_name          = "${var.project_name}-${var.environment}-cognito-sign-in-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "SignInSuccesses"
  namespace           = "AWS/Cognito"
  period              = "300"
  statistic           = "Sum"
  threshold           = "10"
  alarm_description   = "High number of Cognito sign-in errors"
  alarm_actions       = var.sns_alarm_topic_arn != "" ? [var.sns_alarm_topic_arn] : []

  dimensions = {
    UserPool       = aws_cognito_user_pool.usp_users.id
    UserPoolClient = aws_cognito_user_pool_client.usp_web_client.id
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-cognito-sign-in-errors"
  }
}