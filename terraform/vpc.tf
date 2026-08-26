resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "${var.app_name}-vpc" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.app_name}-igw" }
}

# Public subnets only - deliberately no private subnet / NAT Gateway tier.
# A NAT Gateway costs ~$32/month sitting idle even with zero traffic, which
# isn't worth it for a project that's applied briefly to prove it works and
# then destroyed, not run continuously. ECS tasks get a public IP directly
# (still locked down to only accept traffic from the ALB - see
# security_groups.tf), and RDS lives in these same subnets but stays
# effectively private: it's never given a public IP (publicly_accessible =
# false in rds.tf) and its security group only allows the ECS tasks' SG, so
# subnet routing doesn't matter for it. Private subnets + NAT is the more
# production-correct pattern for a service meant to run indefinitely; this
# is a deliberate, cost-driven trade-off for this project's actual scope.
resource "aws_subnet" "public" {
  count                   = length(var.public_subnet_cidrs)
  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.public_subnet_cidrs[count.index]
  availability_zone       = var.availability_zones[count.index]
  map_public_ip_on_launch = true

  tags = { Name = "${var.app_name}-public-${count.index}" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = { Name = "${var.app_name}-public-rt" }
}

resource "aws_route_table_association" "public" {
  count          = length(aws_subnet.public)
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}
