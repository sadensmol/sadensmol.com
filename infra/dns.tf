locals {
  records = {
    apex_a_1    = { name = "sadensmol.com", type = "A", content = "185.199.108.153" }
    apex_a_2    = { name = "sadensmol.com", type = "A", content = "185.199.109.153" }
    apex_a_3    = { name = "sadensmol.com", type = "A", content = "185.199.110.153" }
    apex_a_4    = { name = "sadensmol.com", type = "A", content = "185.199.111.153" }
    apex_aaaa_1 = { name = "sadensmol.com", type = "AAAA", content = "2606:50c0:8000::153" }
    apex_aaaa_2 = { name = "sadensmol.com", type = "AAAA", content = "2606:50c0:8001::153" }
    apex_aaaa_3 = { name = "sadensmol.com", type = "AAAA", content = "2606:50c0:8002::153" }
    apex_aaaa_4 = { name = "sadensmol.com", type = "AAAA", content = "2606:50c0:8003::153" }
    www         = { name = "www.sadensmol.com", type = "CNAME", content = "sadensmol.github.io" }
  }
}

data "cloudflare_dns_records" "blog" {
  for_each = toset([for record in local.records : record.name])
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
  proxied  = true
  ttl      = 1

  lifecycle {
    prevent_destroy = true
  }
}

output "record_import_ids" {
  value = module.adopt.import_ids
}

check "undeclared_blog_records" {
  assert {
    condition     = length(module.adopt.undeclared) == 0
    error_message = "Live blog records that Terraform does not declare (left in place): ${join(", ", [for record in module.adopt.undeclared : "${record.name} ${record.type} ${record.content}"])}."
  }
}
