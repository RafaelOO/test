# OAuth Configuration Outputs

output "oauth_secrets_arn" {
  description = "ARN of the OAuth providers secrets"
  value       = aws_secretsmanager_secret.oauth_providers.arn
}

output "oauth_secrets_name" {
  description = "Name of the OAuth providers secrets"
  value       = aws_secretsmanager_secret.oauth_providers.name
}

output "google_identity_provider_name" {
  description = "Name of the Google identity provider"
  value       = aws_cognito_identity_provider.google.provider_name
}

output "github_identity_provider_name" {
  description = "Name of the GitHub identity provider"
  value       = aws_cognito_identity_provider.github.provider_name
}

output "cognito_oauth_domain" {
  description = "The Cognito OAuth domain"
  value       = aws_cognito_user_pool_domain.oauth_domain.domain
}

output "cognito_oauth_domain_url" {
  description = "The full Cognito OAuth domain URL"
  value       = "https://${aws_cognito_user_pool_domain.oauth_domain.domain}.auth.${data.aws_region.current.name}.amazoncognito.com"
}

output "oauth_callback_urls" {
  description = "OAuth callback URLs"
  value = {
    google = "${var.app_base_url}/api/oauth/google/callback"
    github = "${var.app_base_url}/api/oauth/github/callback"
  }
}

output "oauth_configuration" {
  description = "Complete OAuth configuration for application"
  value = {
    cognito = {
      region       = data.aws_region.current.name
      userPoolId   = var.cognito_user_pool_id
      webClientId  = aws_cognito_user_pool_client.web_client_updated.id
      domain       = aws_cognito_user_pool_domain.oauth_domain.domain
      domainUrl    = "https://${aws_cognito_user_pool_domain.oauth_domain.domain}.auth.${data.aws_region.current.name}.amazoncognito.com"
    }
    providers = {
      google = {
        name = aws_cognito_identity_provider.google.provider_name
        callbackUrl = "${var.app_base_url}/api/oauth/google/callback"
      }
      github = {
        name = aws_cognito_identity_provider.github.provider_name
        callbackUrl = "${var.app_base_url}/api/oauth/github/callback"
      }
    }
    secrets = {
      secretName = aws_secretsmanager_secret.oauth_providers.name
      secretArn  = aws_secretsmanager_secret.oauth_providers.arn
    }
  }
  sensitive = true
}

# Current AWS region
data "aws_region" "current" {}

# IAM role ARN for accessing secrets
output "oauth_secrets_access_role_arn" {
  description = "ARN of the IAM role for accessing OAuth secrets"
  value       = aws_iam_role.oauth_secrets_access_role.arn
}