import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const PROJECT_PAGE = /^\/projects\/[^/]+\//;

let work;
let site;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'projects-tags-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
});

after(() => rmSync(work, { recursive: true, force: true }));

function tagFiles(name) {
  const tags = join(site, 'tags');
  return readdirSync(tags, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(name))
    .map((file) => ({ file, body: readFileSync(join(tags, file), 'utf8') }));
}

test('no tag feed holds a project page', () => {
  const feeds = tagFiles('index.xml');
  const projectItems = feeds.flatMap(({ file, body }) =>
    [...body.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)]
      .map(([, link]) => new URL(link).pathname)
      .filter((path) => PROJECT_PAGE.test(path))
      .map((path) => `${file}: ${path}`),
  );

  assert.ok(existsSync(join(site, 'tags', 'go', 'index.xml')), 'the post tag feed tags/go/index.xml is built');
  assert.deepEqual(projectItems, []);
});

test('no tag page lists a project page', () => {
  const pages = tagFiles('index.html');
  const projectLinks = pages.flatMap(({ file, body }) => {
    const content = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
    return [...content.matchAll(/<a\b[^>]*\shref=["']?([^"'\s>]+)/gi)]
      .map(([, href]) => new URL(href, `${BASE_URL}/tags/${file}`))
      .filter((url) => url.origin === BASE_URL && PROJECT_PAGE.test(url.pathname))
      .map((url) => `${file}: ${url.pathname}`);
  });

  assert.ok(pages.length > 0, 'the tag pages are built');
  assert.deepEqual(projectLinks, []);
});
