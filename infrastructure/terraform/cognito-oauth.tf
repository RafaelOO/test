# Cognito OAuth Identity Providers Configuration
# This file adds Google and GitHub identity providers to the existing Cognito User Pool

# Data source to reference the existing Cognito User Pool
data "aws_cognito_user_pool" "existing" {
  user_pool_id = var.cognito_user_pool_id
}

# Data source to reference the existing Cognito User Pool Client
data "aws_cognito_user_pool_client" "web_client" {
  client_id    = var.cognito_web_client_id
  user_pool_id = var.cognito_user_pool_id
}

# AWS Secrets Manager secret for OAuth provider credentials
resource "aws_secretsmanager_secret" "oauth_providers" {
  name        = "usp/oauth/providers"
  description = "OAuth provider credentials for Google and GitHub"

  tags = {
    Project     = "Universal Stamps Protocol"
    Environment = var.environment
    Component   = "Authentication"
  }
}

# Secret version with OAuth provider credentials
resource "aws_secretsmanager_secret_version" "oauth_providers" {
  secret_id = aws_secretsmanager_secret.oauth_providers.id
  secret_string = jsonencode({
    google = {
      clientId     = var.google_client_id
      clientSecret = var.google_client_secret
    }
    github = {
      clientId     = var.github_client_id
      clientSecret = var.github_client_secret
    }
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# Google Identity Provider
resource "aws_cognito_identity_provider" "google" {
  user_pool_id  = var.cognito_user_pool_id
  provider_name = "Google"
  provider_type = "Google"

  provider_details = {
    client_id                = var.google_client_id
    client_secret            = var.google_client_secret
    authorize_scopes         = "email profile openid"
    attributes_url           = "https://people.googleapis.com/v1/people/me?personFields="
    attributes_url_add_attributes = "true"
    authorize_url            = "https://accounts.google.com/o/oauth2/v2/auth"
    oidc_issuer              = "https://accounts.google.com"
    token_request_method     = "POST"
    token_url                = "https://www.googleapis.com/oauth2/v4/token"
  }

  attribute_mapping = {
    email      = "email"
    given_name = "given_name"
    family_name = "family_name"
    name       = "name"
    picture    = "picture"
    username   = "sub"
  }

  tags = {
    Name        = "Google OAuth Provider"
    Project     = "Universal Stamps Protocol"
    Environment = var.environment
  }
}

# GitHub Identity Provider  
resource "aws_cognito_identity_provider" "github" {
  user_pool_id  = var.cognito_user_pool_id
  provider_name = "GitHub"
  provider_type = "OIDC"

  provider_details = {
    client_id                = var.github_client_id
    client_secret            = var.github_client_secret
    authorize_scopes         = "user:email read:user"
    attributes_url           = "https://api.github.com/user"
    attributes_url_add_attributes = "false"
    authorize_url            = "https://github.com/login/oauth/authorize"
    token_request_method     = "POST"
    token_url                = "https://github.com/login/oauth/access_token"
    oidc_issuer              = "https://github.com"
  }

  attribute_mapping = {
    email    = "email"
    name     = "name"
    picture  = "avatar_url"
    username = "login"
  }

  tags = {
    Name        = "GitHub OAuth Provider"
    Project     = "Universal Stamps Protocol" 
    Environment = var.environment
  }
}

# Update the existing User Pool Client to support identity providers
resource "aws_cognito_user_pool_client" "web_client_updated" {
  name         = "usp-web-client"
  user_pool_id = var.cognito_user_pool_id

  # Keep existing configuration from the original client
  generate_secret                      = false
  prevent_user_existence_errors        = "ENABLED"
  enable_token_revocation             = true
  enable_propagate_additional_user_context_data = false

  # OAuth configuration
  allowed_oauth_flows                 = ["code", "implicit"]
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_scopes                = ["email", "openid", "profile"]

  # Callback URLs for OAuth flows
  callback_urls = [
    "${var.app_base_url}/api/oauth/google/callback",
    "${var.app_base_url}/api/oauth/github/callback",
    "http://localhost:3000/api/oauth/google/callback",
    "http://localhost:3000/api/oauth/github/callback"
  ]

  logout_urls = [
    "${var.app_base_url}/logout",
    "http://localhost:3000/logout"
  ]

  # Add identity providers
  supported_identity_providers = [
    "COGNITO",
    aws_cognito_identity_provider.google.provider_name,
    aws_cognito_identity_provider.github.provider_name
  ]

  # Token validity settings (24 hours)
  access_token_validity  = 24
  id_token_validity     = 24
  refresh_token_validity = 30

  token_validity_units {
    access_token  = "hours"
    id_token     = "hours"
    refresh_token = "days"
  }

  # Read/write attributes
  read_attributes = [
    "email",
    "email_verified",
    "name",
    "picture",
    "given_name",
    "family_name"
  ]

  write_attributes = [
    "email",
    "name", 
    "picture",
    "given_name",
    "family_name"
  ]

  depends_on = [
    aws_cognito_identity_provider.google,
    aws_cognito_identity_provider.github
  ]

  lifecycle {
    # Prevent destruction of the client as it may be referenced elsewhere
    prevent_destroy = true
  }
}

# User Pool Domain for OAuth endpoints
resource "aws_cognito_user_pool_domain" "oauth_domain" {
  domain       = "${var.app_name}-auth-${random_string.domain_suffix.result}"
  user_pool_id = var.cognito_user_pool_id

  depends_on = [
    aws_cognito_identity_provider.google,
    aws_cognito_identity_provider.github
  ]
}

# Random string for unique domain suffix
resource "random_string" "domain_suffix" {
  length  = 8
  special = false
  upper   = false
}

# IAM role for accessing secrets from Lambda/API
resource "aws_iam_role" "oauth_secrets_access_role" {
  name = "${var.app_name}-oauth-secrets-access"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = [
            "lambda.amazonaws.com",
            "ecs-tasks.amazonaws.com"
          ]
        }
      }
    ]
  })

  tags = {
    Name        = "OAuth Secrets Access Role"
    Project     = "Universal Stamps Protocol"
    Environment = var.environment
  }
}

# IAM policy for accessing OAuth secrets
resource "aws_iam_policy" "oauth_secrets_access_policy" {
  name        = "${var.app_name}-oauth-secrets-access"
  description = "Policy to access OAuth provider secrets"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue"
        ]
        Resource = [
          aws_secretsmanager_secret.oauth_providers.arn
        ]
      }
    ]
  })
}

# Attach policy to role
resource "aws_iam_role_policy_attachment" "oauth_secrets_access_attachment" {
  role       = aws_iam_role.oauth_secrets_access_role.name
  policy_arn = aws_iam_policy.oauth_secrets_access_policy.arn
}