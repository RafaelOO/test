# Local backend configuration for development
# For production, this should be configured to use S3 backend
terraform {
  backend "local" {
    path = "terraform.tfstate"
  }
}