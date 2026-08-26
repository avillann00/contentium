terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # No backend block - state is local by design. A real, continuously-run
  # deployment would use `backend "s3"` with a DynamoDB lock table instead;
  # standing up that bucket/table just to hold state for a project that's
  # applied and destroyed on demand (not run continuously) isn't worth the
  # extra always-on resource. Revisit if this ever becomes a real deployment.
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = var.app_name
      ManagedBy = "terraform"
    }
  }
}
