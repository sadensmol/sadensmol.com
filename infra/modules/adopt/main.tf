locals {
  managed_types  = ["A", "AAAA", "CNAME"]
  declared_names = distinct([for record in var.declared : record.name])
  declared_keys  = { for key, record in var.declared : "${record.name}|${record.type}|${lower(record.content)}" => key }
  blog_live = [
    for record in var.live : record
    if contains(local.declared_names, record.name) && contains(local.managed_types, record.type)
  ]
  twin_ids = {
    for record in local.blog_live :
    local.declared_keys["${record.name}|${record.type}|${lower(record.content)}"] => record.id...
    if contains(keys(local.declared_keys), "${record.name}|${record.type}|${lower(record.content)}")
  }
}
