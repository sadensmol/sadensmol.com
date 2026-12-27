mock_provider "cloudflare" {}

mock_provider "github" {
  override_resource {
    target = github_repository_pages.blog
  }
}

variables {
  zone_id = "0123456789abcdef0123456789abcdef"
}

run "declares_the_pages_settings_of_the_blog" {
  command = plan

  assert {
    condition     = github_repository_pages.blog.repository == "sadensmol.com"
    error_message = "The Pages site must belong to the repo sadensmol.com."
  }

  assert {
    condition     = github_repository_pages.blog.build_type == "workflow"
    error_message = "The Pages site must be built by the workflow."
  }

  assert {
    condition     = github_repository_pages.blog.cname == "sadensmol.com"
    error_message = "The Pages site must use the custom domain sadensmol.com."
  }

  assert {
    condition     = github_repository_pages.blog.https_enforced == true
    error_message = "The Pages site must enforce HTTPS."
  }
}
