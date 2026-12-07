import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const SCRIPTS = ['feeds', 'subscribe', 'player', 'music', 'post', 'navigate'];
const RELEASED_LINKS = {
  '/music/?play=tbilisis-mziani-sia': 'თბილისის მზიანი სია',
  '/music/?play=ded-moroz-idet': 'Дед Мороз идет!',
};
const NEW_SONGS = [
  { id: 'dyadya-vasya-povelitel-pomoyki', title: 'Дядя Вася повелитель помойки' },
  { id: 'velikiy-papa-denis', title: 'Великий папа Денис' },
];
const SONG_IDS = ['tbilisis-mziani-sia', 'ded-moroz-idet', ...NEW_SONGS.map(({ id }) => id)];
const PEPA_SONGS = [
  { id: 'pepa-luchshiy-kot-v-mire', title: 'Пепа — лучший кот в мире', file: '/music/Пепа — лучший кот в мире.m4a' },
  { id: 'pepa-ryzhiy-kot', title: 'Пепа, рыжий кот', file: '/music/Пепа, рыжий кот.m4a' },
];
const SINGLES_IDS = [...SONG_IDS, 'belyi-kot-belyash', 'sugroby-u-otryada', ...PEPA_SONGS.map(({ id }) => id)];
const TECH_93_SONGS = [
  { id: 'bukhanochka', file: '/music/Буханочка.m4a' },
  { id: 'kanikuly-s-rezhissyorom', file: '/music/каникулы с режиссёром.mp3' },
];

let work;
let site;
let music;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'music-page-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--minify', '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
  music = readFileSync(join(site, 'music', 'index.html'), 'utf8');
});

after(() => rmSync(work, { recursive: true, force: true }));

function attributes(tag) {
  const found = {};
  for (const [, name, double, single, bare] of tag.slice(0, -1).matchAll(/\s([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) {
    found[name] = (double ?? single ?? bare ?? '').replaceAll('&#43;', '+');
  }
  return found;
}

function rows() {
  const found = [...music.matchAll(/<li class="?track[" ][\s\S]*?(?=<li|<\/ol>)/g)].map(([html]) => {
    const row = attributes(html.match(/<li[^>]*>/)[0]);
    const parts = [...html.matchAll(/(<(a|span)\s[^>]*>)([^<]*)<\/\2>/g)].map(([, tag, , text]) => ({ ...attributes(tag), text }));
    return { id: row['data-track-id'], parts, ...Object.fromEntries(parts.map((part) => [part.class, part])) };
  });
  assert.notEqual(found.length, 0, 'no rows in the playlist');
  return found;
}

function scripts(html) {
  return [...html.matchAll(/<script\s[^>]*\bsrc=[^>]*>/g)].map(([tag]) => attributes(tag));
}

test('E-a the Music page has no panel, idle text or label', () => {
  const main = music.match(/<main>[\s\S]*<\/main>/)[0];

  assert.match(main, /class="?track-list/);
  assert.doesNotMatch(main, /<audio|player-idle|player-label|id="?player["\s>]/);
  assert.doesNotMatch(music, /Now Playing|Select a track to play/);
});

test('D-b the playlist has a header and numbers its rows', () => {
  const order = [/<main>/, /class="?playlist["\s>]/, /class="?album-title"?>[^<]+</, /class="?track-list["\s>]/].map((part) => music.search(part));
  const lists = [...music.matchAll(/class="?album-title"?>[^<]+<[\s\S]*?<\/ol>/g)].map(([list]) => [...list.matchAll(/class="?track-number"?>([^<]*)</g)].map(([, number]) => number));

  assert.ok(order[0] > 0);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(lists.flat().length, rows().length);
  assert.deepEqual(lists, lists.map((list) => list.map((_, index) => `Track ${index + 1}`)));
});

test('G-b each row starts with a hidden toggle button, then the title link', () => {
  const found = [...music.matchAll(/<li class="?track[" ][^>]*>\s*(<button[^>]*>)\s*<\/button>\s*<a [^>]*class="?track-play"?[^>]*>([^<]*)</g)];

  assert.equal(found.length, rows().length);
  for (const [, tag, title] of found) {
    const { type, class: name, hidden, 'aria-label': label } = attributes(tag);
    assert.deepEqual([type, name, hidden, label], ['button', 'track-toggle', '', `Play ${title}`]);
  }
});

test('D-i each row holds the title, number, download link and share link in order', () => {
  for (const { parts } of rows()) {
    assert.deepEqual(parts.map((part) => part.class), ['track-play', 'track-number', 'track-download', 'track-share']);
    assert.deepEqual([parts[2].text, parts[3].text], ['Download', 'Share']);
  }
});

test('D-i each download link saves the song of its row', () => {
  for (const row of rows()) {
    assert.ok('download' in row['track-download']);
    assert.equal(row['track-download'].href, row['track-play'].href);
  }
});

test('D-i each share link names the id of its row', () => {
  for (const row of rows()) assert.equal(row['track-share'].href, `/music/?play=${row.id}`);
});

test('D-l each row has its own id in the documented form', () => {
  const ids = rows().map((row) => row.id);

  assert.deepEqual(ids.filter((id) => !/^[a-z0-9-]+$/.test(id ?? '')), []);
  assert.equal(new Set(ids).size, ids.length);
});

test('D-h2 the released share links still name their songs', () => {
  const titles = Object.fromEntries(rows().map((row) => [row['track-share'].href, row['track-play'].text]));

  for (const [href, title] of Object.entries(RELEASED_LINKS)) assert.equal(titles[href], title);
});

function singlesRows() {
  const all = rows();
  return all.slice(all.findIndex((row) => row.id === SONG_IDS[0]));
}

test('TECH-45 the rows are numbered Track 1 to Track 4', () => {
  assert.deepEqual(singlesRows().slice(0, 4).map((row) => row['track-number'].text), ['Track 1', 'Track 2', 'Track 3', 'Track 4']);
});

test('TECH-45 the play and download links of each new song point to its own file', () => {
  const found = rows()
    .filter((row) => NEW_SONGS.some(({ id }) => id === row.id))
    .map((row) => [row.id, decodeURIComponent(row['track-play'].href), decodeURIComponent(row['track-download'].href), 'download' in row['track-download']]);

  assert.deepEqual(found, NEW_SONGS.map(({ id, title }) => [id, `/music/${title}.mp3`, `/music/${title}.mp3`, true]));
});

test('TECH-45 the rows carry the share ids in order', () => {
  assert.deepEqual(singlesRows().slice(0, SONG_IDS.length).map((row) => row.id), SONG_IDS);
});

test('TECH-45 the share link of each new song names its id', () => {
  const found = rows()
    .filter((row) => NEW_SONGS.some(({ id }) => id === row.id))
    .map((row) => [row.id, row['track-share'].href]);

  assert.deepEqual(found, NEW_SONGS.map(({ id }) => [id, `/music/?play=${id}`]));
});

test('TECH-45 the share links name the four songs', () => {
  const titles = Object.fromEntries(rows().map((row) => [row['track-share'].href, row['track-play'].text]));

  const expected = {
    ...RELEASED_LINKS,
    ...Object.fromEntries(NEW_SONGS.map(({ id, title }) => [`/music/?play=${id}`, title])),
  };

  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((href) => [href, titles[href]])), expected);
});

test('TECH-47 the Singles rows run from Track 1 to Track 8', () => {
  assert.deepEqual(singlesRows().slice(0, SINGLES_IDS.length).map((row) => row['track-number'].text), SINGLES_IDS.map((_, index) => `Track ${index + 1}`));
});

test('TECH-47 the Singles rows carry the share ids of the eight songs in order', () => {
  assert.deepEqual(singlesRows().slice(0, SINGLES_IDS.length).map((row) => row.id), SINGLES_IDS);
});

test('TECH-47 the share links of the new songs name their songs', () => {
  const titles = Object.fromEntries(rows().map((row) => [row['track-share'].href, row['track-play'].text]));

  assert.deepEqual(PEPA_SONGS.map((song) => titles[`/music/?play=${song.id}`]), PEPA_SONGS.map((song) => song.title));
});

test('TECH-47 the download link of each new song saves its own file', () => {
  const titles = PEPA_SONGS.map((song) => song.title);
  const found = rows()
    .filter((row) => titles.includes(row['track-play'].text))
    .map((row) => [row['track-play'].text, decodeURIComponent(new URL(row['track-download'].href, 'https://sadensmol.com').pathname)]);

  assert.deepEqual(found, PEPA_SONGS.map((song) => [song.title, song.file]));
});

test('TECH-93 the Singles rows run from Track 1 to Track 10 with the two new songs last', () => {
  assert.deepEqual(
    singlesRows().map((row) => [row.id, row['track-number'].text]),
    [...SINGLES_IDS, ...TECH_93_SONGS.map(({ id }) => id)].map((id, index) => [id, `Track ${index + 1}`]),
  );
});

test('TECH-93 the play and download links of each new song point to its own file', () => {
  const found = rows()
    .filter((row) => TECH_93_SONGS.some(({ id }) => id === row.id))
    .map((row) => [row.id, decodeURIComponent(row['track-play'].href), decodeURIComponent(row['track-download'].href), 'download' in row['track-download']]);

  assert.deepEqual(found, TECH_93_SONGS.map(({ id, file }) => [id, file, file, true]));
});

test('E-f every page loads the six scripts in order with matching integrity hashes', () => {
  const pages = readdirSync(site, { recursive: true })
    .filter((name) => name.endsWith('.html'))
    .map((name) => ({ name, html: readFileSync(join(site, name), 'utf8') }))
    .filter(({ html }) => /<main\b/.test(html));
  assert.ok(pages.some(({ name }) => name === join('music', 'index.html')));

  for (const { name, html } of pages) {
    const loaded = scripts(html);
    assert.deepEqual(loaded.map(({ src }) => src.match(/\/js\/([a-z]+)\./)[1]), SCRIPTS, name);
    for (const { src, integrity, defer } of loaded) {
      const file = readFileSync(join(site, new URL(src, 'https://sadensmol.com').pathname));
      assert.equal(defer, '', name);
      assert.equal(integrity, `sha256-${createHash('sha256').update(file).digest('base64')}`, name);
    }
  }
});

test('E-f no page depends on a script inside main', () => {
  const found = readdirSync(site, { recursive: true })
    .filter((name) => name.endsWith('.html'))
    .flatMap((name) => {
      const main = readFileSync(join(site, name), 'utf8').match(/<main\b[\s\S]*<\/main>/)?.[0] ?? '';
      return [...main.matchAll(/<script[^>]*>/g)].map(([tag]) => tag).filter((tag) => attributes(tag).type !== 'application/ld+json').map((tag) => `${name}: ${tag}`);
    });

  assert.match(readFileSync(join(site, 'about', 'index.html'), 'utf8'), /<main\b[\s\S]*application\/ld\+json[\s\S]*<\/main>/);
  assert.deepEqual(found, []);
});
