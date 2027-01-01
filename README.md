# sadensmol.com

Personal blog built with [Hugo](https://gohugo.io/) and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Local development

```sh
cp .env.sample .env   # fill in the values, see below
make up               # hugo server on http://localhost:1313
make add-post         # create a new post
make infra-check      # Terraform fmt, validate and tests in Docker (mock providers, no credentials)
```

`.env` is gitignored and loaded by `make`.

## Music

The Music page groups the songs into albums. The page shows one album at a time, with a tab bar above it. Each album has a Play album button that plays only the songs of this album in a loop, a Stop button and a Shuffle toggle.

The player bar at the top of every page has Previous and Next buttons. Next plays the song that would follow when the current song ends. Previous goes back through the songs that played in the album, or to the song before the current one when none did. Headphone buttons, lock-screen controls and media keys skip songs in the same way, in browsers that support the Media Session API.

Opening a shared song link starts that song when the browser allows autoplay. If the browser blocks it, select **Play linked track** in the player.

To add a song to an album:

1. Put the audio file (`.mp3` or `.m4a`) in `static/music/`, named `<title>.<extension>`.
2. Add an entry to the `tracks` of the album in `albums` in `content/music.md`, with the `id`, the `title` and the `src` (`/music/<file name>`). The `id` is the part of the share link after `/music/?play=`: use lowercase Latin letters, digits and dashes, keep it unique over all albums, and never change it later. The album lists the songs in this order.
3. Add the song to the song lists in the tests (`tests/music.test.mjs`, `tests/music-albums.test.mjs`), then run `npm ci && npm test`.

To add an album, add an entry to `albums` in `content/music.md` with an `id` (lowercase Latin letters, digits and dashes; the tab link is `/music/#<id>`), a `title` and its `tracks`. The tab bar lists the albums in this order. When the address names no album, the page shows the album of the song in the player, playing or paused, and scrolls to that song; with no song in the player, the first album shows.

The notice below the albums (all music is made with AI tools and is free to use) is the `notice` field in `content/music.md`.

## Email subscriptions

Readers subscribe through a form at the end of each post and at the top of the Blog page. Subscribers are stored in [Buttondown](https://buttondown.com).

On every deploy, the workflow compares the live `/posts/index.json` with the new build. After the deploy succeeds, it emails each new post (title, description and a link) with `.github/scripts/notify-subscribers.sh`.

| Setting | Local (`.env`) | CI (GitHub → Settings → Secrets and variables → Actions) |
|---|---|---|
| Buttondown username (renders the form) | `HUGO_PARAMS_BUTTONDOWN_USERNAME` | variable `BUTTONDOWN_USERNAME` |
| Buttondown API key (sends emails) | `BUTTONDOWN_API_KEY` | secret `BUTTONDOWN_API_KEY` |

The form is hidden when the username is not set. The API key needs `email_access` and `sending_access` set to `write`.

To send an email by hand (it goes to **all** subscribers):

```sh
set -a; . ./.env; set +a
NEW_POSTS='[{"title":"…","url":"https://sadensmol.com/posts/…/","description":"…"}]' \
  bash .github/scripts/notify-subscribers.sh
```

## Infrastructure

Terraform in `infra/` describes the hosting setup of the blog:

- The nine DNS records of the blog on the Cloudflare zone `sadensmol.com`, all proxied with automatic TTL: four A and four AAAA records of `sadensmol.com` with the GitHub Pages addresses, and `www.sadensmol.com` as a CNAME to `sadensmol.github.io`.
- The GitHub Pages settings of `sadensmol/sadensmol.com`: built by the workflow, custom domain `sadensmol.com`, HTTPS enforced.

The zone is shared. Other projects (gladius, anemica) own their own records on it, and this Terraform never reads, imports or changes them. It looks only at the A, AAAA and CNAME records of `sadensmol.com` and `www.sadensmol.com`.

### How CI applies it

The workflow `.github/workflows/infra.yml` runs on every push and pull request that changes `infra/` or the workflow:

1. The job `infra` checks the Terraform with no credentials: `fmt`, `validate`, `terraform test` with mock Cloudflare and GitHub providers, and the tests of the two helper scripts (`node --test infra/tests/*.test.mjs`).
2. On `main`, the job `apply` runs in the GitHub environment `infra`. It fails at once and names each missing secret. `infra/state-backend.sh` derives the R2 keys of the state bucket from the Cloudflare token (key id = token id, secret = SHA-256 of the token) and writes `infra/backend.hcl`. Then `terraform apply` runs with its state in the R2 bucket `sadensmol-com-tfstate`. Each secret reaches only the step that needs it.

Only CI applies the Terraform. Nobody runs `terraform apply` from a laptop. The Hugo deploy (`deploy.yml`) is separate and does not wait for the infra.

### Adoption without downtime

Before each plan, Terraform reads the live A, AAAA and CNAME records of the two blog names (`infra/modules/adopt`):

- A live record with the same name, type and content as a declared one is imported with its own record id. An import changes only the Terraform state, so the record and the blog stay as they are.
- A declared record with no live twin is created.
- A live record with no declared twin stays in place. The apply shows the warning `undeclared_blog_records`, which names it.

The Pages site is imported by the repo name. Every blog record and the Pages site carry `prevent_destroy`, so Terraform refuses any plan that would delete or replace them. To stop managing a record, replace its declaration with a `removed` block with `lifecycle { destroy = false }`. Never just delete it from the code.

### Secrets and permissions

| Secret (GitHub environment `infra`) | Holds |
|---|---|
| `CLOUDFLARE_API_TOKEN` | an account-owned Cloudflare API token, see below |
| `CLOUDFLARE_ACCOUNT_ID` | the Cloudflare account (R2 endpoint, token check) |
| `CLOUDFLARE_ZONE_ID` | the id of the zone `sadensmol.com` |
| `INFRA_GITHUB_TOKEN` | a fine-grained GitHub token, see below |

The Cloudflare token has only these permissions:

- Zone → DNS → Edit, on the zone `sadensmol.com` only. Cloudflare cannot limit a token to single records, so Terraform itself keeps to the blog records.
- Account → Workers R2 Storage Bucket Item Read and Write, on the bucket `sadensmol-com-tfstate` only. It cannot reach other buckets, such as the anemica state.

The GitHub token is a fine-grained token on the repo `sadensmol/sadensmol.com` only, with an expiry date:

- Administration: Read and write. GitHub requires it to change the Pages settings. It also allows deleting the repo, so the token lives only in the environment `infra`.
- Pages: Read and write.
- Metadata: Read.

The four secrets live only in the environment `infra`, never as repository secrets. `infra/github/infra-environment.sh` sets the environment up through the GitHub API: one deployment branch rule, `main`, and no admin bypass. It deletes a repository-level copy of a secret only when the environment holds the same name. It exits 1 and names each gap, and 0 when the environment is complete. You can run it again safely.

One-time owner steps:

1. In Cloudflare, create the R2 bucket `sadensmol-com-tfstate`. The token can reach only this bucket, so it cannot create the bucket itself.
2. Create the Cloudflare token and the GitHub token with the permissions above.
3. Run `infra/github/infra-environment.sh`. It creates the environment.
4. Set each secret: `gh secret set <NAME> --env infra --repo sadensmol/sadensmol.com`.
5. Run `infra/github/infra-environment.sh` again. It must exit 0.
6. Start the first apply: `gh workflow run infra.yml --ref main`. Its log shows `will be imported` for each live blog record that matches, and the `undeclared_blog_records` warning for any record left aside.

