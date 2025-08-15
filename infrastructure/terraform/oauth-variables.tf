# OAuth Variables for Cognito Identity Providers

# Cognito Configuration (should match existing infrastructure)
variable "cognito_user_pool_id" {
  description = "The ID of the existing Cognito User Pool"
  type        = string
  default     = "eu-central-1_zUjp6Zj4a"
}

variable "cognito_web_client_id" {
  description = "The ID of the existing Cognito Web Client"
  type        = string
  default     = "1kgs8pnsv45eqqan1907bqp3vp"
}

variable "cognito_api_client_id" {
  description = "The ID of the existing Cognito API Client"
  type        = string
  default     = "66c1e515cc8e7n1m3nk9nm7f60"
}

variable "cognito_domain" {
  description = "The existing Cognito domain"
  type        = string
  default     = "usp-development-auth-dd1c4a02"
}

# Google OAuth Configuration
variable "google_client_id" {
  description = "Google OAuth Client ID"
  type        = string
  sensitive   = true
}

variable "google_client_secret" {
  description = "Google OAuth Client Secret"
  type        = string
  sensitive   = true
}

# GitHub OAuth Configuration  
variable "github_client_id" {
  description = "GitHub OAuth Client ID"
  type        = string
  sensitive   = true
}

variable "github_client_secret" {
  description = "GitHub OAuth Client Secret"
  type        = string
  sensitive   = true
}

# Application Configuration
variable "app_name" {
  description = "Application name for resource naming"
  type        = string
  default     = "usp"
}

variable "app_base_url" {
  description = "Base URL of the application"
  type        = string
  default     = "https://universalstamps.io"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "development"
}