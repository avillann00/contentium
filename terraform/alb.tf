resource "aws_lb" "main" {
  name               = "${var.app_name}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id
}

resource "aws_lb_target_group" "backend" {
  name        = "${var.app_name}-backend-tg"
  port        = var.backend_container_port
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"

  health_check {
    path                = "/"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
  }
}

resource "aws_lb_target_group" "frontend" {
  name        = "${var.app_name}-frontend-tg"
  port        = var.frontend_container_port
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"

  health_check {
    path                = "/"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
  }
}

# HTTP only - no ACM certificate/HTTPS listener, since that needs a real
# domain to validate against and this project isn't buying one just for
# practice infra. The ALB's own AWS-generated DNS name is enough to prove
# the architecture works end to end.
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.frontend.arn
  }
}

locals {
  # Path-based routing to the backend target group, on the same ALB DNS name
  # as the frontend. This is what lets the frontend call the API via a
  # same-origin relative path (NEXT_PUBLIC_API_URL="") instead of needing to
  # know the ALB's hostname at Docker *build* time - which would otherwise be
  # a chicken-and-egg problem, since the ALB doesn't exist yet when the
  # frontend image gets built.
  backend_path_patterns = ["/socials/*", "/users/*", "/payments/*"]
}

resource "aws_lb_listener_rule" "backend_routes" {
  count        = length(local.backend_path_patterns)
  listener_arn = aws_lb_listener.http.arn
  priority     = count.index + 1

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.backend.arn
  }

  condition {
    path_pattern {
      values = [local.backend_path_patterns[count.index]]
    }
  }
}
