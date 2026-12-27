# Project memory

## Product

- Personal blog built with Hugo and deployed to GitHub Pages.

## Article review and publication

- Keep all draft article content local until full review and explicit approval of the current draft.
- Local commits are allowed. Do not push to GitHub, create a PR, or upload draft content before review completion.
- Use local service-owned headless Plannotator review before any PR exists; a registered PR Test is not a pre-review requirement.
- Never automatically open, reopen, or reload companion pages or browser tabs.
- When a local draft is ready, send one verified Plannotator review link in its Slack thread. The owner opens it later.
- Apply owner comments and new material, preserve comments, and repeat review until the owner explicitly approves the current draft.
- Send a fresh link only for a genuinely revised, ready draft. Do not repost unchanged content or require immediate review.
- Dismissal, a closed tab, or approval of an earlier revision never approves the current draft.
- Never ask the owner for technical setup; the control room owns local headless review transport.
- After explicit approval of the current draft, follow the normal GitHub and release stages. Do not merge or deploy before approval.

## Article content

- Articles disclose no private data of an employer or client: no internal hosts, private repos, people, channels, ticket prefixes, partner or customer names, tokens or internal numbers.
- Articles disclose no specifics of the owner's own machines or setup: no hardware model, CPU, memory, swap, disk sizes or free space, hostnames, versions, or security measures (disk encryption, memory guards). Describe the setup only in general terms, in text and in images.

## Images

- Inspect every article image. Scale large images proportionally with their complete composition and natural aspect ratio.
- Crop only to illustrate a specific detail under discussion. Keep intrinsic image height; use no cover crop or clipped fixed-height frame.

## Social text

- After confirmed article deployment, use the article-writing skill to generate LinkedIn, X.com, and Threads text drafts only.
- Generate no social drafts before confirmed deployment. Publish social text only after a separate request.

## Infrastructure

- The blog DNS records (`sadensmol.com`, `www.sadensmol.com`) and the GitHub Pages settings live in Terraform in `infra/`; change them only there, never by hand in a dashboard.
- Only CI applies the Terraform (workflow `infra`, job `apply`, from `main`); nobody runs `terraform apply` from a laptop.
- The Cloudflare zone `sadensmol.com` is shared: this repo manages only the blog records; other projects (gladius, anemica) own their own records.
- Terraform never deletes or replaces a blog record or the Pages site; existing records are imported, and a record leaves management through a `removed` block that keeps it.
- Deploy tokens have only the permissions the Terraform needs, and live only in the GitHub environment `infra`, open to `main` only.
