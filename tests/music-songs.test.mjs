import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const SONGS = [
  { id: 'tbilisis-mziani-sia', title: 'თბილისის მზიანი სია' },
  { id: 'ded-moroz-idet', title: 'Дед Мороз идет!' },
  { id: 'dyadya-vasya-povelitel-pomoyki', title: 'Дядя Вася повелитель помойки' },
  { id: 'velikiy-papa-denis', title: 'Великий папа Денис' },
  { id: 'belyi-kot-belyash', title: 'Белый кот Беляш' },
  { id: 'sugroby-u-otryada', title: 'Сугробы у отряда' },
];
const NEW_SONGS = [
  { ...SONGS[4], number: 'Track 5', sha256: '163e12ae4def8367cb92d0a383caa2dcd5f38458320403a38762f1cdf0a4017c' },
  { ...SONGS[5], number: 'Track 6', sha256: 'be875af6ec881f9675503ab43136b6492f0d907b858e570b3803b7a16f2cf78d' },
];

let work;
let site;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'music-songs-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
});

after(() => rmSync(work, { recursive: true, force: true }));

function attributes(tag) {
  const found = {};
  const body = tag.replace(/^<[a-z0-9]+/i, '').replace(/>$/, '');
  for (const [, name, double, single, bare] of body.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) {
    found[name.toLowerCase()] = (double ?? single ?? bare ?? '').replaceAll('&amp;', '&').replaceAll('&#43;', '+').replaceAll('&#34;', '"');
  }
  return found;
}

function pathOf(href) {
  return decodeURIComponent(new URL(href, `${BASE_URL}/music/`).pathname);
}

function shareOf(href) {
  const url = new URL(href, `${BASE_URL}/music/`);
  return `${url.pathname}${url.search}`;
}

function rows() {
  const html = readFileSync(join(site, 'music', 'index.html'), 'utf8');
  return [...html.matchAll(/<li\s[^>]*class=["']?track["'\s][\s\S]*?<\/li>/gi)].map(([row]) => {
    const parts = Object.fromEntries(
      [...row.matchAll(/(<(?:a|span|button)\s[^>]*>)([^<]*)</gi)].map(([, tag, text]) => {
        const found = attributes(tag);
        return [found.class, { ...found, text: text.trim() }];
      }),
    );
    return { id: attributes(row.match(/<li[^>]*>/)[0])['data-track-id'], ...parts };
  });
}

function singlesRows() {
  const all = rows();
  return all.slice(all.findIndex((row) => row.id === SONGS[0].id)).slice(0, SONGS.length);
}

function rowOf(title) {
  const found = rows().filter((row) => row['track-play']?.text === title);
  assert.equal(found.length, 1, `rows titled "${title}"`);
  return found[0];
}

function mp3Files() {
  return readdirSync(join(site, 'music'))
    .filter((name) => /\.mp3$/i.test(name) && statSync(join(site, 'music', name)).isFile());
}

function looseName(name) {
  return name.normalize('NFC').replace(/\.mp3$/i, '').replace(/^\d+-/, '').replace(/\s*\(1\)/g, '').replaceAll('-', ' ');
}

test('AC1 the music page lists the four songs in order', () => {
  assert.deepEqual(singlesRows().map((row) => row['track-play']?.text), SONGS.map((song) => song.title));
});

test('AC1 the new rows show Track 3 and Track 4', () => {
  assert.deepEqual(NEW_SONGS.map(({ title }) => rowOf(title)['track-number']?.text), NEW_SONGS.map((song) => song.number));
});

test('AC2 the site publishes exactly the four song files', () => {
  const files = mp3Files();

  assert.deepEqual(SONGS.map(({ title }) => `${title}.mp3`).filter((name) => !files.includes(name)), []);
  assert.deepEqual(files.map((name) => `/music/${name}`).sort(), rows().map((row) => pathOf(row['track-play'].href)).filter((path) => /\.mp3$/i.test(path)).sort());
});

for (const { title, sha256 } of NEW_SONGS) {
  test(`AC2 the published bytes of ${title} match the attachment`, () => {
    const path = join(site, 'music', `${title}.mp3`);

    assert.ok(existsSync(path), `music/${title}.mp3 is not published`);
    assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), sha256);
  });
}

test('AC3 each new row links its title and download to its own file and labels its play button', () => {
  const found = NEW_SONGS.map(({ title }) => {
    const row = rowOf(title);
    return [pathOf(row['track-play'].href), pathOf(row['track-download']?.href ?? ''), 'download' in (row['track-download'] ?? {}), row['track-toggle']?.['aria-label']];
  });

  assert.deepEqual(found, NEW_SONGS.map(({ title }) => [`/music/${title}.mp3`, `/music/${title}.mp3`, true, `Play ${title}`]));
  for (const [file] of found) assert.ok(existsSync(join(site, file)), `${file} is not published`);
});

test('AC4 the new songs have their share links', () => {
  assert.deepEqual(
    NEW_SONGS.map(({ title }) => shareOf(rowOf(title)['track-share']?.href ?? '')),
    ['/music/?play=belyi-kot-belyash', '/music/?play=sugroby-u-otryada'],
  );
});

test('AC4 the four song ids are unique and in the documented form', () => {
  const ids = rows().map((row) => row.id);

  assert.deepEqual(singlesRows().map((row) => row.id), SONGS.map((song) => song.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.filter((id) => !/^[a-z0-9-]+$/.test(id ?? '')), []);
});

test('AC5 every share link names its own song', () => {
  const titles = Object.fromEntries(rows().map((row) => [shareOf(row['track-share']?.href ?? ''), row['track-play']?.text]));

  assert.equal(Object.keys(titles).length, rows().length);
  assert.deepEqual(SONGS.map(({ id }) => titles[`/music/?play=${id}`]), SONGS.map(({ title }) => title));
});

test('AC6 the file of Белый кот Беляш is published under its NFC title', () => {
  const title = NEW_SONGS[0].title;
  const found = mp3Files().filter((name) => name.normalize('NFD') === `${title}.mp3`.normalize('NFD'));

  assert.ok(title.normalize('NFC') === title && title.normalize('NFD') !== title);
  assert.deepEqual(found, [`${title}.mp3`]);
  assert.deepEqual(mp3Files().filter((name) => name.normalize('NFC') !== name), []);
  assert.equal(rowOf(title)['track-play'].text.normalize('NFC'), rowOf(title)['track-play'].text);
});

for (const { title } of NEW_SONGS) {
  test(`AC6 the file of ${title} carries no attachment prefix, dashes or (1)`, () => {
    assert.deepEqual(mp3Files().filter((name) => looseName(name) === title), [`${title}.mp3`]);
  });
}
