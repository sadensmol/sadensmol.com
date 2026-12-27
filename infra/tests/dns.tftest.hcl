mock_provider "cloudflare" {}

mock_provider "github" {
  override_resource {
    target = github_repository_pages.blog
  }
}

variables {
  zone_id = "0123456789abcdef0123456789abcdef"
}

run "declares_the_nine_blog_records" {
  command = plan

  assert {
    condition = { for key, record in cloudflare_dns_record.blog : key => "${record.name} ${record.type} ${record.content}" } == {
      apex_a_1    = "sadensmol.com A 185.199.108.153"
      apex_a_2    = "sadensmol.com A 185.199.109.153"
      apex_a_3    = "sadensmol.com A 185.199.110.153"
      apex_a_4    = "sadensmol.com A 185.199.111.153"
      apex_aaaa_1 = "sadensmol.com AAAA 2606:50c0:8000::153"
      apex_aaaa_2 = "sadensmol.com AAAA 2606:50c0:8001::153"
      apex_aaaa_3 = "sadensmol.com AAAA 2606:50c0:8002::153"
      apex_aaaa_4 = "sadensmol.com AAAA 2606:50c0:8003::153"
      www         = "www.sadensmol.com CNAME sadensmol.github.io"
    }
    error_message = "Terraform must declare exactly the nine blog records with the GitHub Pages addresses."
  }

  assert {
    condition     = length(cloudflare_dns_record.blog) == 9 && alltrue([for record in cloudflare_dns_record.blog : record.proxied == true && record.ttl == 1])
    error_message = "Every blog record must be proxied with automatic TTL (1)."
  }

  assert {
    condition     = length(cloudflare_dns_record.blog) == 9 && alltrue([for record in cloudflare_dns_record.blog : record.zone_id == var.zone_id])
    error_message = "Every blog record must live on the given zone."
  }
}

run "manages_only_blog_names_of_the_managed_types" {
  command = plan

  assert {
    condition = length(cloudflare_dns_record.blog) > 0 && alltrue([
      for record in cloudflare_dns_record.blog :
      contains(["sadensmol.com", "www.sadensmol.com"], record.name) && contains(["A", "AAAA", "CNAME"], record.type)
    ])
    error_message = "Every managed record must be named sadensmol.com or www.sadensmol.com and have type A, AAAA or CNAME."
  }
}

run "refuses_an_empty_zone_id" {
  command = plan

  variables {
    zone_id = ""
  }

  expect_failures = [var.zone_id]
}
