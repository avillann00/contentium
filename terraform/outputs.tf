output "alb_dns_name" {
  description = "Public entrypoint - both the app itself and its path-routed API calls go through this one hostname"
  value       = aws_lb.main.dns_name
}

output "backend_ecr_repository_url" {
  value = aws_ecr_repository.backend.repository_url
}

output "frontend_ecr_repository_url" {
  value = aws_ecr_repository.frontend.repository_url
}

output "rds_endpoint" {
  value = aws_db_instance.main.endpoint
}

output "github_actions_role_arn" {
  description = "Set this as the AWS_GITHUB_ACTIONS_ROLE_ARN repo secret for the CI workflow's build-and-push job"
  value       = aws_iam_role.github_actions.arn
}
