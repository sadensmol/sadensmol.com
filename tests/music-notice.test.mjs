import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const MUSIC_PAGE = join('music', 'index.html');
const NOTICE = /<(\w+)\s[^>]*class="?music-notice"?[^>]*>([\s\S]*?)<\/\1>/g;
const ENTITIES = { '&#34;': '"', '&quot;': '"', '&#39;': "'", '&rsquo;': "'", '&ldquo;': '"', '&rdquo;': '"', '&amp;': '&' };

let work;
let site;
let music;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'music-notice-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--minify', '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
  music = readFileSync(join(site, MUSIC_PAGE), 'utf8');
});

after(() => rmSync(work, { recursive: true, force: true }));

function notices(html) {
  return [...html.matchAll(NOTICE)].map((match) => ({ tag: match[1], inner: match[2], start: match.index }));
}

function onlyNotice() {
  const found = notices(music);
  assert.equal(found.length, 1, 'the Music page must hold exactly one music-notice element');
  return found[0];
}

function noticeText() {
  return onlyNotice().inner.replace(/&#34;|&quot;|&#39;|&rsquo;|&ldquo;|&rdquo;|&amp;/g, (entity) => ENTITIES[entity]).replace(/\s+/g, ' ');
}

test('AC1 the Music page notice says all its music is made with AI tools', () => {
  const text = noticeText();

  assert.match(text, /\ball (the )?music\b/i);
  assert.match(text, /\bAI tools?\b/);
});

test('AC2 the notice lets anyone use, copy, share, distribute and list the music', () => {
  const text = noticeText();

  for (const verb of ['use', 'copy', 'share', 'distribute', 'list']) assert.match(text, new RegExp(`\\b${verb}\\b`, 'i'), verb);
  assert.match(text, /\bany purpose\b/i);
});

test('AC2 the notice asks for no permission and no payment and gives no warranty', () => {
  const text = noticeText();

  assert.match(text, /\b(no|without)\b[^.]*\bpermission\b/i);
  assert.match(text, /\b(no|without)\b[^.]*\bpayment\b/i);
  assert.match(text, /"as is"/i);
  assert.match(text, /\b(no|without)\b[^.]*\bwarrant(y|ies)\b/i);
});

test('AC3 the notice is one plain paragraph after the album list, inside the article', () => {
  const notice = onlyNotice();
  const playlistEnd = music.lastIndexOf('</section>', music.indexOf('</article>'));

  assert.equal(notice.tag, 'p');
  assert.doesNotMatch(notice.inner, /</, 'the notice holds no inline markup (bold, icon, link, heading)');
  assert.ok(music.search(/class="?playlist["\s>]/) < notice.start, 'the notice comes after the playlist starts');
  assert.ok(playlistEnd < notice.start, 'the notice comes after the album list ends');
  assert.ok(notice.start < music.indexOf('</article>'), 'the notice stays inside the article');
});

test('AC4 the notice is outside every album section, so the tabs never hide it', () => {
  const notice = onlyNotice();
  const albums = [...music.matchAll(/<section class="?album"?\s[\s\S]*?<\/ol>\s*<\/section>/g)].map((match) => [match.index, match.index + match[0].length]);

  assert.notEqual(albums.length, 0, 'no album sections on the Music page');
  assert.deepEqual(albums.filter(([start, end]) => start < notice.start && notice.start < end), []);
});

test('AC5 only the Music page shows the notice', () => {
  const pages = readdirSync(site, { recursive: true })
    .filter((name) => name.endsWith('.html'))
    .filter((name) => notices(readFileSync(join(site, name), 'utf8')).length > 0);

  assert.deepEqual(pages, [MUSIC_PAGE]);
});
