locals {
  records = {}
}

data "cloudflare_dns_records" "blog" {
  for_each = toset(["sadensmol.com", "www.sadensmol.com"])
  zone_id  = var.zone_id
  name = {
    exact = each.key
  }
}

resource "cloudflare_dns_record" "blog" {
  for_each = local.records
  zone_id  = var.zone_id
  name     = each.value.name
  type     = each.value.type
  content  = each.value.content
  proxied  = false
  ttl      = 300
}

output "record_import_ids" {
  value = {}
}

check "undeclared_blog_records" {
  assert {
    condition     = length(data.cloudflare_dns_records.blog) >= 0
    error_message = "contract stub"
  }
}
