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

The Music page groups the songs into albums. The page shows one album at a time, with a tab bar above it. Each album has a Play album button that plays only the songs of this album in a loop, a Stop button and a Shuffle toggle.

The player bar at the top of every page has Previous and Next buttons. Next plays the song that would follow when the current song ends. Previous goes back through the songs that played in the album, or to the song before the current one when none did. Headphone buttons, lock-screen controls and media keys skip songs in the same way, in browsers that support the Media Session API.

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
