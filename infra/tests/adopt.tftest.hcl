variables {
  declared = {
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

run "adopts_live_twins_by_their_own_ids" {
  command = plan

  module {
    source = "./modules/adopt"
  }

  variables {
    live = [
      { id = "rec-apex-a-3", name = "sadensmol.com", type = "A", content = "185.199.110.153" },
      { id = "rec-apex-aaaa-2", name = "sadensmol.com", type = "AAAA", content = "2606:50c0:8001::153" },
      { id = "rec-www", name = "www.sadensmol.com", type = "CNAME", content = "sadensmol.github.io" },
    ]
  }

  assert {
    condition = tomap(output.import_ids) == tomap({
      apex_a_3    = "rec-apex-a-3"
      apex_aaaa_2 = "rec-apex-aaaa-2"
      www         = "rec-www"
    })
    error_message = "Each live twin must be adopted with its own record id, and a declared record without a live twin must not be in the import choice."
  }

  assert {
    condition     = length(output.undeclared) == 0
    error_message = "Live twins of declared records must not be reported as undeclared."
  }
}

run "adopts_one_id_when_a_record_is_live_twice" {
  command = plan

  module {
    source = "./modules/adopt"
  }

  variables {
    live = [
      { id = "rec-apex-a-1", name = "sadensmol.com", type = "A", content = "185.199.108.153" },
      { id = "rec-apex-a-1-copy", name = "sadensmol.com", type = "A", content = "185.199.108.153" },
    ]
  }

  assert {
    condition     = tomap(output.import_ids) == tomap({ apex_a_1 = "rec-apex-a-1" })
    error_message = "Two equal live records must yield one import of the first record id, not a plan error."
  }
}

run "never_adopts_other_names_or_types" {
  command = plan

  module {
    source = "./modules/adopt"
  }

  variables {
    live = [
      { id = "rec-apex-a-1", name = "sadensmol.com", type = "A", content = "185.199.108.153" },
      { id = "rec-apex-txt", name = "sadensmol.com", type = "TXT", content = "185.199.109.153" },
      { id = "rec-apex-mx", name = "sadensmol.com", type = "MX", content = "sadensmol.github.io" },
      { id = "rec-gladius", name = "gladius.sadensmol.com", type = "A", content = "185.199.110.153" },
    ]
  }

  assert {
    condition     = tomap(output.import_ids) == tomap({ apex_a_1 = "rec-apex-a-1" })
    error_message = "Only the live A twin may be adopted: a TXT, an MX or a record of another name must never be chosen for import."
  }

  assert {
    condition     = length(output.undeclared) == 0
    error_message = "Records of other names or types must not be reported as undeclared blog records."
  }
}

run "lists_undeclared_live_blog_records" {
  command = plan

  module {
    source = "./modules/adopt"
  }

  variables {
    live = [
      { id = "rec-apex-a-1", name = "sadensmol.com", type = "A", content = "185.199.108.153" },
      { id = "rec-apex-old", name = "sadensmol.com", type = "A", content = "192.0.2.10" },
      { id = "rec-www-old", name = "www.sadensmol.com", type = "CNAME", content = "old.example.net" },
    ]
  }

  assert {
    condition     = sort([for record in output.undeclared : "${record.name} ${record.type} ${record.content}"]) == tolist(["sadensmol.com A 192.0.2.10", "www.sadensmol.com CNAME old.example.net"])
    error_message = "Each live A, AAAA or CNAME on a blog name without a declared twin must be listed with its name, type and content."
  }

  assert {
    condition     = tomap(output.import_ids) == tomap({ apex_a_1 = "rec-apex-a-1" })
    error_message = "An undeclared live record must stay out of the import choice while its declared neighbour is adopted."
  }
}
