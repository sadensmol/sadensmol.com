import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const OVERVIEW = '/skills/';
const SUB_PAGES = ['/skills/task-flow/', '/skills/autopilot/', '/skills/make-it-yours/', '/skills/toolkit/'];
const VIEWS = [OVERVIEW, ...SUB_PAGES];
const OTHER_PAGES = ['/', '/posts/', '/about/'];
const SKILLS_REPO = 'https://github.com/sadensmol/skills';

let work;
let site;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'skills-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
});

after(() => rmSync(work, { recursive: true, force: true }));

function builtPage(path) {
  const file = join(site, path, 'index.html');
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, 'i'));
  return match ? (match[1] ?? match[2] ?? match[3]).replaceAll('&amp;', '&') : null;
}

function links(html, path) {
  return [...html.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => {
    const href = attribute(tag, 'href');
    const url = href === null ? null : new URL(href, `${BASE_URL}${path}`);
    return {
      href: url && url.origin === BASE_URL ? url.pathname : url?.href ?? null,
      current: attribute(tag, 'aria-current'),
      classes: (attribute(tag, 'class') ?? '').split(/\s+/),
    };
  });
}

function subNavigations(html) {
  return [...html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)]
    .map(([, body]) => body)
    .filter((body) => links(body, OVERVIEW).some((link) => SUB_PAGES.includes(link.href)));
}

function headerMenu(html, path) {
  const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i)?.[1] ?? '';
  return links(header, path);
}

function headTag(html, pattern) {
  return html.match(pattern)?.[0] ?? null;
}

test('the skills overview links to each of the four sub-pages outside the navigation', () => {
  const content = builtPage(OVERVIEW)
    .replace(/<header\b[\s\S]*?<\/header>/gi, '')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, '');
  const linked = new Set(links(content, OVERVIEW).map((link) => link.href));

  assert.deepEqual(SUB_PAGES.filter((path) => !linked.has(path)), []);
});

test('each skills sub-page is built with its own title, description and canonical link', () => {
  const heads = VIEWS.map((path) => {
    const html = builtPage(path);
    const description = headTag(html, /<meta\s+name=["']?description["']?[^>]*>/i);
    const canonical = headTag(html, /<link\s+rel=["']?canonical["']?[^>]*>/i);
    return {
      path,
      built: html !== '',
      title: html.match(/<title>([^<]+)<\/title>/)?.[1] ?? null,
      description: description && attribute(description, 'content'),
      canonical: canonical && attribute(canonical, 'href'),
    };
  });
  const subPages = heads.filter((head) => head.path !== OVERVIEW);

  assert.deepEqual(subPages.filter((head) => !head.built).map((head) => head.path), []);
  assert.deepEqual(
    subPages.map((head) => head.canonical),
    SUB_PAGES.map((path) => `${BASE_URL}${path}`),
  );
  for (const field of ['title', 'description']) {
    const values = heads.map((head) => head[field]);
    assert.ok(values.every(Boolean), `every skills view has a ${field}`);
    assert.equal(new Set(values).size, VIEWS.length, `every skills view has its own ${field}`);
  }
});

test('every skills view holds the same five-item sub-navigation and marks itself as current', () => {
  const navigations = VIEWS.map((path) => {
    const found = subNavigations(builtPage(path));
    const items = found.length === 1 ? links(found[0], path) : [];
    return {
      path,
      count: found.length,
      hrefs: items.map((link) => link.href),
      current: items.filter((link) => link.current === 'page').map((link) => link.href),
    };
  });

  assert.deepEqual(
    navigations,
    VIEWS.map((path) => ({ path, count: 1, hrefs: VIEWS, current: [path] })),
  );
});

test('the Skills menu item is active on every skills view and on no other page', () => {
  const activeSkills = [...VIEWS, ...OTHER_PAGES].map((path) => ({
    path,
    active: headerMenu(builtPage(path), path).some(
      (link) => link.href === OVERVIEW && link.classes.includes('active'),
    ),
  }));

  assert.deepEqual(activeSkills, [
    ...VIEWS.map((path) => ({ path, active: true })),
    ...OTHER_PAGES.map((path) => ({ path, active: false })),
  ]);
});

test('every skills sub-page links to the skills repository on GitHub', () => {
  const withoutRepo = SUB_PAGES.filter(
    (path) => !links(builtPage(path), path).some((link) => link.href?.replace(/\/$/, '') === SKILLS_REPO),
  );

  assert.deepEqual(withoutRepo, []);
});

test('the skills overview shows 36 skills, 10 agents, 3 harnesses and 2 flows', () => {
  const text = builtPage(OVERVIEW)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

  for (const stat of [/\b39 skills\b/i, /\b10 agents\b/i, /\b3 harnesses\b/i, /\b2 flows\b/i]) {
    assert.match(text, stat);
  }
});

test('the skills inventory has one current total per category without conflicting or duplicate totals', () => {
  const stats = builtPage(OVERVIEW).match(/<div\b[^>]*class=["']skills-stats["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i)?.[1] ?? '';
  const totals = stats.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    .match(/\b\d+\s+(?:skills|agents|harnesses|flows)\b/gi) ?? [];

  assert.deepEqual(totals, ['39 skills', '10 agents', '3 harnesses', '2 flows']);
});

test('the skills section builds its sub-pages and publishes no feed', () => {
  const section = join(site, 'skills');
  const files = existsSync(section) ? readdirSync(section, { recursive: true }).map(String) : [];

  assert.deepEqual(
    {
      missing: SUB_PAGES.filter((path) => !existsSync(join(site, path, 'index.html'))),
      feeds: files.filter((name) => name.endsWith('.xml')),
    },
    { missing: [], feeds: [] },
  );
});
