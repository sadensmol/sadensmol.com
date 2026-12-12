import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const PROFILE = `${BASE_URL}/images/profile.jpg`;

let work;
let site;

function post(slug, front, body) {
  return [`+++\ntitle = '${slug}'\nslug = '${slug}'\ndate = 2026-01-02\n${front}+++\n`, body].join('\n');
}

before(() => {
  work = mkdtempSync(join(tmpdir(), 'preview-test-'));
  site = join(work, 'public');
  const content = join(work, 'content');
  cpSync(join(ROOT, 'content'), content, { recursive: true });
  const posts = join(content, 'posts');
  writeFileSync(join(posts, 'with-images.md'), post('with-images', '', 'Text.\n\n![First.](/images/posts/a.jpg)\n\n![Second.](/images/posts/b.jpg)\n'));
  writeFileSync(join(posts, 'with-own-image.md'), post('with-own-image', "image = '/images/posts/chosen.jpg'\n", '![First.](/images/posts/a.jpg)\n'));
  writeFileSync(join(posts, 'without-images.md'), post('without-images', '', 'Only text.\n'));
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--contentDir', content, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
});

after(() => rmSync(work, { recursive: true, force: true }));

function ogImage(slug) {
  const html = readFileSync(join(site, 'posts', '2026', '01', slug, 'index.html'), 'utf8');
  return {
    og: html.match(/og:image["']? content=["']?([^"' >]+)/)?.[1],
    twitter: html.match(/twitter:image["']? content=["']?([^"' >]+)/)?.[1],
  };
}

test('a post without its own image shows its first image in link previews', () => {
  assert.deepEqual(ogImage('with-images'), { og: `${BASE_URL}/images/posts/a.jpg`, twitter: `${BASE_URL}/images/posts/a.jpg` });
});

test('the image of the front matter wins over the first image of the post', () => {
  assert.deepEqual(ogImage('with-own-image'), { og: `${BASE_URL}/images/posts/chosen.jpg`, twitter: `${BASE_URL}/images/posts/chosen.jpg` });
});

test('a post with no image at all shows the site image', () => {
  assert.deepEqual(ogImage('without-images'), { og: PROFILE, twitter: PROFILE });
});
