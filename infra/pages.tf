import {
  to = github_repository_pages.blog
  id = "sadensmol.com"
}

resource "github_repository_pages" "blog" {
  repository     = "sadensmol.com"
  build_type     = "workflow"
  cname          = "sadensmol.com"
  https_enforced = true

  lifecycle {
    prevent_destroy = true
  }
}
