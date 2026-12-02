# sadensmol.com

Personal blog built with [Hugo](https://gohugo.io/) and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Local development

```sh
cp .env.sample .env   # fill in the values, see below
make up               # hugo server on http://localhost:1313
make add-post         # create a new post
```

`.env` is gitignored and loaded by `make`.

## Music

To add a song to the Music page:

1. Put the mp3 or m4a file in `static/music/`.
2. Add an entry to `tracks` in `content/music.md`, with the `id`, the `title` and the `src` (`/music/<file name>`, with its `.mp3` or `.m4a` extension). The `id` is the part of the share link after `/music/?play=`: use lowercase Latin letters, digits and dashes, keep it unique, and never change it later. The page lists the songs in this order.
3. Update `tests/music.test.mjs`, then run `npm ci && npm test`:
   - Add the song to `SONGS`, in the same order as `tracks`. Set the `title` and the `sha256` of the file (`sha256sum "static/music/<file name>"`), and the `file` (`<title>.mp3` or `<title>.m4a`).
   - In the `AC4 no song title or file name contains "(1)"` test, set the expected count to two times the number of songs.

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
