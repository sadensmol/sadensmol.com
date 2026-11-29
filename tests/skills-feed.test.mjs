import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';

let work;
let site;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'skills-feed-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
});

after(() => rmSync(work, { recursive: true, force: true }));

test('the home feed holds no skills sub-page', () => {
  const items = [...readFileSync(join(site, 'index.xml'), 'utf8').matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)]
    .map(([, link]) => new URL(link).pathname);

  assert.ok(items.length > 0, 'the home feed has items');
  assert.deepEqual(items.filter((path) => /^\/skills\/[^/]+\//.test(path)), []);
});
