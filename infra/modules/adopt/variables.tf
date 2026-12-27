variable "live" {
  type = list(object({
    id      = string
    name    = string
    type    = string
    content = string
  }))
}

variable "declared" {
  type = map(object({
    name    = string
    type    = string
    content = string
  }))
}
