import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const PROGRAMMING_METAL = [
  { id: 'sustained-focus', title: 'Sustained Focus', sha256: '334b8d9a98021a0dbb31171fa5d594a65d278854292a5b3f38e3dee61596642e' },
  { id: 'planning-with-cc', title: 'Planning with CC', sha256: 'a8ab7758cfebd38870b393eb85314de8d2a6c735d5ea4e3567326332ef6a83b7' },
  { id: 'vs-code', title: 'VS Code', sha256: 'f79ec84eea7ef151a961250d138b016677e6d25c283235ec37e33030fba92432' },
  { id: 'claude-code', title: 'Claude Code', sha256: '8b2e04bc8c8862ac36968c6dffa12809268f6a28ab8e37dfd2fe1ae36d237e7b' },
  { id: 'codex-fight', title: 'Codex Fight', sha256: 'b61a76e3aeef19edf02654cad0307e6e5a9452836a83a90022c447c567df349f' },
];
const SINGLES = [
  { id: 'tbilisis-mziani-sia', title: 'თბილისის მზიანი სია' },
  { id: 'ded-moroz-idet', title: 'Дед Мороз идет!' },
  { id: 'dyadya-vasya-povelitel-pomoyki', title: 'Дядя Вася повелитель помойки' },
  { id: 'velikiy-papa-denis', title: 'Великий папа Денис' },
  { id: 'belyi-kot-belyash', title: 'Белый кот Беляш' },
  { id: 'sugroby-u-otryada', title: 'Сугробы у отряда' },
  { id: 'pepa-luchshiy-kot-v-mire', title: 'Пепа — лучший кот в мире', extension: 'm4a' },
  { id: 'pepa-ryzhiy-kot', title: 'Пепа, рыжий кот', extension: 'm4a' },
  { id: 'bukhanochka', title: 'Буханочка', extension: 'm4a' },
  { id: 'kanikuly-s-rezhissyorom', title: 'каникулы с режиссёром' },
];
const ALBUMS = [
  { id: 'programming-metal', title: 'Programming Metal' },
  { id: 'programming-dark', title: 'Programming Dark' },
  { id: 'singles', title: 'Singles' },
];

let work;
let site;
let music;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'music-albums-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
  music = readFileSync(join(site, 'music', 'index.html'), 'utf8');
});

after(() => rmSync(work, { recursive: true, force: true }));

function attributes(tag) {
  const found = {};
  const body = tag.replace(/^<[a-z0-9]+/i, '').replace(/\/?>$/, '');
  for (const [, name, double, single, bare] of body.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) {
    found[name.toLowerCase()] = (double ?? single ?? bare ?? '').replaceAll('&amp;', '&').replaceAll('&#43;', '+').replaceAll('&#34;', '"');
  }
  return found;
}

function hasClass(element, name) {
  return (element.class ?? '').split(/\s+/).includes(name);
}

function textOf(html) {
  return html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&').trim();
}

function elements(html, tag) {
  return [...html.matchAll(new RegExp(`(<${tag}(?:\\s[^>]*)?>)([\\s\\S]*?)<\\/${tag}>`, 'gi'))].map(([whole, open, body]) => ({
    ...attributes(open),
    text: textOf(body),
    html: whole,
    at: html.indexOf(whole),
  }));
}

function addressOf(href) {
  const url = new URL(href, `${BASE_URL}/music/`);
  return `${decodeURIComponent(url.pathname)}${url.search}${url.hash}`;
}

function main() {
  const found = music.match(/<main\b[\s\S]*<\/main>/);
  assert.ok(found, 'the Music page has no main');
  return found[0];
}

function albumNav() {
  const found = elements(main(), 'nav').filter((nav) => hasClass(nav, 'album-nav'));
  assert.equal(found.length, 1, 'album navigation bars on the Music page');
  return found[0];
}

function albumSections() {
  return [...main().matchAll(/<section\s[^>]*>/gi)]
    .map(([open]) => ({ open, at: main().indexOf(open), ...attributes(open) }))
    .filter((section) => hasClass(section, 'album'))
    .map((section) => ({ ...section, html: main().slice(section.at, main().indexOf('</section>', section.at)) }));
}

function albumOf(id) {
  const found = albumSections().filter((section) => section.id === id);
  assert.equal(found.length, 1, `album sections with the id ${id}`);
  return found[0];
}

function rowsOf(section) {
  return [...section.html.matchAll(/<li\s[^>]*class=["']?track["'\s][\s\S]*?<\/li>/gi)].map(([row]) => {
    const parts = [...row.matchAll(/(<(a|span|button)\s[^>]*>)([^<]*)<\/\2>/gi)].map(([, open, , text]) => ({ ...attributes(open), text: text.trim() }));
    return { id: attributes(row.match(/<li[^>]*>/)[0])['data-track-id'], parts, ...Object.fromEntries(parts.map((part) => [part.class, part])) };
  });
}

test('AC1 the Music page shows the album bar with Programming Metal and then Singles above the songs', () => {
  const nav = albumNav();
  const entries = elements(nav.html, 'a');

  assert.equal(nav['aria-label'], 'Albums');
  assert.deepEqual(
    entries.map((entry) => [entry.text, addressOf(entry.href)]),
    ALBUMS.map(({ id, title }) => [title, `/music/#${id}`]),
  );
  const firstRow = main().search(/<li\s[^>]*class=["']?track["'\s]/i);
  assert.ok(firstRow > nav.at, 'the album bar comes before the first song');
});

test('AC2 without JavaScript every album section shows inside the playlist', () => {
  const sections = albumSections();
  const playlist = main().search(/<section\s[^>]*class=["']?playlist["'\s>]/i);

  assert.deepEqual(
    sections.map((section) => [section.id, section['data-album-id'], 'hidden' in section]),
    ALBUMS.map(({ id }) => [id, id, false]),
  );
  assert.ok(playlist >= 0 && sections.every((section) => section.at > playlist), 'the album sections are inside section.playlist');
});

test('AC6 each album has its title and hidden Play album, Stop and Shuffle buttons', () => {
  const found = ALBUMS.map(({ id }) => {
    const section = albumOf(id);
    const title = elements(section.html, 'h2').filter((heading) => hasClass(heading, 'album-title'));
    const buttons = elements(section.html, 'button').filter((button) => !hasClass(button, 'track-toggle'));
    return {
      title: title.map((heading) => heading.text),
      buttons: buttons.map((button) => [button.class, button.type, button.text, 'hidden' in button, button['aria-pressed'] ?? null]),
    };
  });

  assert.deepEqual(
    found,
    ALBUMS.map(({ title }) => ({
      title: [title],
      buttons: [
        ['album-play', 'button', 'Play album', true, null],
        ['album-stop', 'button', 'Stop', true, null],
        ['album-shuffle', 'button', 'Shuffle', true, 'false'],
      ],
    })),
  );
});

test('AC3 Programming Metal lists its five songs in order as Track 1 to Track 5', () => {
  const rows = rowsOf(albumOf('programming-metal'));

  assert.deepEqual(
    rows.map((row) => [row['track-play']?.text, row['track-number']?.text]),
    PROGRAMMING_METAL.map(({ title }, index) => [title, `Track ${index + 1}`]),
  );
});

test('AC4 each new song is published as its title with .m4a and matches its attachment', () => {
  const found = PROGRAMMING_METAL.map(({ title }) => {
    const path = join(site, 'music', `${title}.m4a`);
    return existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : `music/${title}.m4a is not published`;
  });

  assert.deepEqual(found, PROGRAMMING_METAL.map(({ sha256 }) => sha256));
});

test('AC4 each new row has the play toggle, title link, number, Download link and Share link', () => {
  const rows = rowsOf(albumOf('programming-metal'));

  assert.deepEqual(
    rows.map((row) => ({
      id: row.id,
      parts: row.parts.map((part) => part.class),
      toggle: [row['track-toggle']?.type, 'hidden' in (row['track-toggle'] ?? {}), row['track-toggle']?.['aria-label']],
      play: addressOf(row['track-play']?.href ?? ''),
      download: [addressOf(row['track-download']?.href ?? ''), 'download' in (row['track-download'] ?? {}), row['track-download']?.text],
      share: [addressOf(row['track-share']?.href ?? ''), row['track-share']?.text],
    })),
    PROGRAMMING_METAL.map(({ id, title }) => ({
      id,
      parts: ['track-toggle', 'track-play', 'track-number', 'track-download', 'track-share'],
      toggle: ['button', true, `Play ${title}`],
      play: `/music/${title}.m4a`,
      download: [`/music/${title}.m4a`, true, 'Download'],
      share: [`/music/?play=${id}`, 'Share'],
    })),
  );
});

test('AC5 Singles lists its songs in order as Track 1 to Track 10 with their files, ids and share links', () => {
  const rows = rowsOf(albumOf('singles'));

  assert.deepEqual(
    rows.map((row) => [row.id, row['track-play']?.text, row['track-number']?.text, addressOf(row['track-play']?.href ?? ''), addressOf(row['track-share']?.href ?? '')]),
    SINGLES.map(({ id, title, extension = 'mp3' }, index) => [id, title, `Track ${index + 1}`, `/music/${title}.${extension}`, `/music/?play=${id}`]),
  );
});
