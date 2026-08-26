variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "app_name" {
  description = "Short name used to prefix/tag all resources"
  type        = string
  default     = "contentium"
}

variable "github_repo" {
  description = "owner/repo, for scoping the GitHub Actions OIDC trust policy"
  type        = string
  default     = "avillann00/contentium"
}

# --- Networking ---

variable "vpc_cidr" {
  type    = string
  default = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "One CIDR per AZ. See vpc.tf for why there's no private/NAT tier."
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "availability_zones" {
  type    = list(string)
  default = ["us-east-1a", "us-east-1b"]
}

# --- Database ---

variable "db_name" {
  type    = string
  default = "contentium"
}

variable "db_username" {
  type    = string
  default = "contentium"
}

variable "db_instance_class" {
  description = "db.t4g.micro is free-tier eligible on a new AWS account"
  type        = string
  default     = "db.t4g.micro"
}

# --- Containers ---

variable "backend_image_tag" {
  type    = string
  default = "latest"
}

variable "frontend_image_tag" {
  type    = string
  default = "latest"
}

variable "backend_container_port" {
  type    = number
  default = 8000
}

variable "frontend_container_port" {
  type    = number
  default = 3000
}

variable "task_cpu" {
  description = "CPU units per Fargate task (256 = 0.25 vCPU) - deliberately small, no autoscaling; see ecs.tf"
  type        = number
  default     = 256
}

variable "task_memory" {
  description = "Memory (MB) per Fargate task"
  type        = number
  default     = 512
}

# --- App secrets ---
# In a real, continuously-run production setup every one of these would live
# in Secrets Manager too, read the same way DATABASE_URL is (see rds.tf +
# ecs.tf). Kept as plain (sensitive) Terraform variables here to keep this
# module's scope focused on demonstrating the core VPC/ECS/RDS/ALB pattern
# rather than building out N secret resources for a project not meant to run
# continuously.

variable "nextauth_secret" {
  type      = string
  sensitive = true
}

variable "stripe_secret_key" {
  type      = string
  sensitive = true
}

variable "stripe_secret_webhook" {
  type      = string
  sensitive = true
}

variable "stripe_price_id" {
  type      = string
  sensitive = true
}

variable "google_client_id" {
  type    = string
  default = ""
}

variable "google_client_secret" {
  type      = string
  sensitive = true
  default   = ""
}
