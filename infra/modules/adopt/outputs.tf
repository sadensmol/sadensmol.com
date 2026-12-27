output "import_ids" {
  value = { for key, ids in local.twin_ids : key => ids[0] }
}

output "undeclared" {
  value = [
    for record in local.blog_live : { name = record.name, type = record.type, content = record.content }
    if !contains(keys(local.declared_keys), "${record.name}|${record.type}|${lower(record.content)}")
  ]
}
