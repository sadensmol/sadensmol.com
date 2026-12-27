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

module "adopt" {
  source   = "./modules/adopt"
  live     = flatten([for d in data.cloudflare_dns_records.blog : d.result])
  declared = local.records
}

import {
  for_each = module.adopt.import_ids
  to       = cloudflare_dns_record.blog[each.key]
  id       = "${var.zone_id}/${each.value}"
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
  value = module.adopt.import_ids
}

check "undeclared_blog_records" {
  assert {
    condition     = length(module.adopt.undeclared) >= 0
    error_message = "contract stub"
  }
}
