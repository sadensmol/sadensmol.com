import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const OVERVIEW = '/projects/';
const OTHER_PAGES = ['/', '/posts/', '/skills/', '/about/'];

// The project data as content/projects.md held it at d9d0d15, before the split.
const PROJECTS = [
  {
    name: 'blogger',
    path: '/projects/blogger/',
    tagline: 'Your morning tech reading, picked by an AI that knows your taste',
    description:
      'You follow twenty great blogs and read none of them. Blogger reads every one, throws out the noise and drops the few posts you will actually love into Slack, right on time for your morning coffee.',
    features: [
      {
        icon: '☕',
        title: 'Five posts. Not five hundred.',
        text: "Each morning you get the best new posts, each with a summary and one line on why it is for you. Can't wait? Type /show.",
      },
      {
        icon: '🎯',
        title: 'It gets you. Then it gets you better.',
        text: "Tap 👍 or 👎. An LLM rewrites your interest profile, and tomorrow's picks land closer.",
      },
      {
        icon: '🔭',
        title: "Finds blogs you didn't know you needed",
        text: '/discover searches the web for blogs like your favourites. One click on + Add and they are in.',
      },
      {
        icon: '🧹',
        title: 'Cleans up after itself',
        text: 'A blog that keeps missing gets benched. A good post you skipped gets a second chance a week later.',
      },
      {
        icon: '⏰',
        title: 'Never misses a morning',
        text: 'Box asleep at digest time? The digest posts the moment it wakes up. A failed run tries again.',
      },
      {
        icon: '🔒',
        title: 'Your box, your subscriptions',
        text: 'One Go binary in Docker on a Jetson. Runs the official Claude Code CLI, falls back to Codex, then to a local model.',
      },
    ],
    image: null,
    tags: ['Go', 'Slack bot', 'LLM agents', 'Self-hosted'],
    links: ['https://github.com/sadensmol/blogger'],
  },
  {
    name: 'ivms777',
    path: '/projects/ivms777/',
    tagline: "Your photo library, turned into films you'll want to watch",
    description:
      'Thousands of photos you never look at again. ivms777 understands every one of them, then lets you search them, talk to them and relive them as narrated films. All on your own machine. Not one photo goes to the cloud.',
    features: [
      {
        icon: '🔎',
        title: 'Search the way you remember',
        text: 'Type "dogs in snow" or a name. Your words become date and tag filters, and the right moment comes up.',
      },
      {
        icon: '💬',
        title: 'Ask your photos anything',
        text: 'Chat answers from your own library and shows the photos behind every answer. Never one it did not find.',
      },
      {
        icon: '📚',
        title: 'Albums that build themselves',
        text: 'Memories groups your life into named stories like "Family night in Ontario". Or browse by date, camera or place.',
      },
      {
        icon: '🎬',
        title: 'Every memory becomes a film',
        text: 'Press Play: an AI-written story, a spoken narration and a composed score, cut to your photos. Regenerate for a new take.',
      },
      {
        icon: '🎙️',
        title: 'Told in a voice you love',
        text: 'Record 5–30 seconds of someone you know, and the film speaks in their voice.',
      },
      {
        icon: '⬇️',
        title: 'Keep it forever',
        text: 'Download the film as MP4 or WebM, straight from the browser. No ffmpeg, no server render.',
      },
    ],
    image: '/images/projects/ivms777.jpg',
    tags: ['Python', 'Local AI', 'llama.cpp · Gemma 4', 'SigLIP · MusicGen'],
    links: ['https://github.com/sadensmol/ivms777'],
  },
  {
    name: 'ivms666',
    path: '/projects/ivms666/',
    tagline: 'The DVR web app your camera vendor never shipped',
    description:
      'Your Hikvision-style DVR/NVR, finally in a browser tab that just works. One command, zero installs.',
    features: [
      {
        icon: '📺',
        title: 'Every camera, one tab',
        text: 'Live view, snapshots, motion, recordings, event log and diagnostics. Group devices any way you like.',
      },
      {
        icon: '🛰️',
        title: 'Finds cameras you forgot you had',
        text: 'A pipelined RTSP scanner sweeps a whole subnet, finds every stream and tests the logins as it goes.',
      },
      {
        icon: '🛡️',
        title: 'No lockouts',
        text: "It tries logins one at a time per device, so a scan does not trip your DVR's lockout.",
      },
      {
        icon: '🔐',
        title: 'Passwords stay home',
        text: 'The local server keeps them. The browser never sees them.',
      },
      {
        icon: '🪶',
        title: 'Zero dependencies',
        text: 'Pure Python standard library. No pip, no brew, nothing to break.',
      },
      {
        icon: '🔗',
        title: 'Paste and go',
        text: 'Paste any rtsp:// URL and the camera is set up. Your setup is saved for the next launch.',
      },
    ],
    image: '/images/projects/ivms666.jpg',
    tags: ['Python', 'Zero-dependency', 'RTSP / ISAPI', 'Self-hosted'],
    links: ['https://github.com/sadensmol/ivms666'],
  },
];
const PROJECT_PAGES = [...PROJECTS.map((project) => project.path), '/projects/gladius/'];
const VIEWS = [OVERVIEW, ...PROJECT_PAGES];

let work;
let site;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'projects-test-'));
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

function decode(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&rsquo;', '’')
    .replaceAll('&lsquo;', '‘')
    .replaceAll('&rdquo;', '”')
    .replaceAll('&ldquo;', '“')
    .replaceAll('&ndash;', '–')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function normalized(text) {
  return text.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, 'i'));
  return match ? decode(match[1] ?? match[2] ?? match[3]) : null;
}

function resolved(href, path) {
  const url = new URL(href, `${BASE_URL}${path}`);
  return url.origin === BASE_URL ? url.pathname : url.href.replace(/\/$/, '');
}

function links(html, path) {
  return [...html.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => {
    const href = attribute(tag, 'href');
    return {
      href: href === null ? null : resolved(href, path),
      current: attribute(tag, 'aria-current'),
      classes: (attribute(tag, 'class') ?? '').split(/\s+/),
    };
  });
}

function main(html) {
  return html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
}

function withoutNavigation(html) {
  return html.replace(/<nav\b[\s\S]*?<\/nav>/gi, '');
}

function text(html) {
  return normalized(decode(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')));
}

function subNavigations(html) {
  return [...html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)]
    .map(([, body]) => body)
    .filter((body) => links(body, OVERVIEW).some((link) => PROJECT_PAGES.includes(link.href)));
}

function headerMenu(html, path) {
  const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i)?.[1] ?? '';
  return links(header, path);
}

function headTag(html, pattern) {
  return html.match(pattern)?.[0] ?? null;
}

function nextLinks(html, path) {
  const content = withoutNavigation(main(html));
  const labelled = [...content.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
    .filter(([, inner]) => /\bnext\b/i.test(text(inner)))
    .map(([tag]) => tag);
  const preceded = [...content.matchAll(/\bNext\b\s*:?\s*(?:<(?!\/?a\b)[^>]*>\s*)*(<a\b[^>]*>)/g)].map(
    ([, tag]) => tag,
  );
  const hrefs = [...labelled, ...preceded].map((tag) => attribute(tag, 'href')).filter((href) => href !== null);
  return [...new Set(hrefs.map((href) => resolved(href, path)))];
}

test('the projects overview links to the three project pages in order, each card with its name and tagline', () => {
  const content = withoutNavigation(main(builtPage(OVERVIEW)));
  const projectLinks = [
    ...new Set(links(content, OVERVIEW).map((link) => link.href).filter((href) => PROJECT_PAGES.includes(href))),
  ];
  const overviewText = text(content);
  const positions = PROJECTS.flatMap((project) => [project.name, project.tagline]).map((part) =>
    overviewText.indexOf(normalized(part)),
  );

  assert.deepEqual(projectLinks, PROJECT_PAGES);
  const cards = [...content.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
    .filter(([tag]) => (attribute(tag, 'class') ?? '').split(/\s+/).includes('skills-card'));
  assert.deepEqual(cards.map(([tag]) => resolved(attribute(tag, 'href'), OVERVIEW)), PROJECT_PAGES);
  assert.equal(text(cards.at(-1)?.[1].match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? ''), 'Gladius');
  assert.ok(text(cards.at(-1)?.[1].match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '').length > 0,
    'the Gladius card has a tagline');
  assert.ok(
    positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])),
    `the overview shows each project name followed by its tagline, in order: ${positions.join(', ')}`,
  );
});

test('the projects overview holds no feature text of any project', () => {
  const overviewText = text(main(builtPage(OVERVIEW)));
  const shown = PROJECTS.flatMap((project) => project.features.map((feature) => feature.text)).filter((featureText) =>
    overviewText.includes(normalized(featureText)),
  );

  assert.ok(overviewText.length > 0, 'the projects overview is built');
  assert.deepEqual(shown, []);
});

test('each project page is built with its own title, description and canonical link', () => {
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

  assert.deepEqual(heads.filter((head) => !head.built).map((head) => head.path), []);
  assert.deepEqual(
    heads.map((head) => head.canonical),
    VIEWS.map((path) => `${BASE_URL}${path}`),
  );
  for (const field of ['title', 'description']) {
    const values = heads.map((head) => head[field]);
    assert.ok(values.every(Boolean), `every projects view has a ${field}`);
    assert.equal(new Set(values).size, VIEWS.length, `every projects view has its own ${field}`);
  }
});

test('every projects view holds the same four-item sub-navigation and marks itself as current', () => {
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

test('the Projects menu item is active on every projects view and on no other page', () => {
  const activeProjects = [...VIEWS, ...OTHER_PAGES].map((path) => ({
    path,
    active: headerMenu(builtPage(path), path).some(
      (link) => link.href === OVERVIEW && link.classes.includes('active'),
    ),
  }));

  assert.deepEqual(activeProjects, [
    ...VIEWS.map((path) => ({ path, active: true })),
    ...OTHER_PAGES.map((path) => ({ path, active: false })),
  ]);
});

for (const project of PROJECTS) {
  test(`the ${project.name} page shows all content the project had before`, () => {
    const content = main(builtPage(project.path));
    const pageText = text(content);
    const images = [...content.matchAll(/<img\b[^>]*>/gi)]
      .map(([tag]) => attribute(tag, 'src'))
      .filter((src) => src !== null)
      .map((src) => resolved(src, project.path));
    const hrefs = links(content, project.path).map((link) => link.href);
    const expectedTexts = [
      ['tagline', project.tagline],
      ['description', project.description],
      ...project.features.flatMap((feature) => [
        ['feature icon', feature.icon],
        ['feature title', feature.title],
        ['feature text', feature.text],
      ]),
      ...project.tags.map((tag) => ['tag', tag]),
    ];

    const missing = [
      ...expectedTexts.filter(([, part]) => !pageText.includes(normalized(part))).map(([kind, part]) => `${kind}: ${part}`),
      ...(project.image !== null && !images.includes(project.image) ? [`image: ${project.image}`] : []),
      ...project.links.filter((url) => !hrefs.includes(url)).map((url) => `link: ${url}`),
    ];

    assert.ok(content !== '', `the ${project.name} page is built`);
    assert.deepEqual(missing, []);
  });
}

test('the project pages link Next to the following project and the last one has no Next link', () => {
  const next = PROJECT_PAGES.map((path) => {
    const html = builtPage(path);
    return { path, built: html !== '', next: nextLinks(html, path) };
  });

  assert.deepEqual(next, [
    { path: '/projects/blogger/', built: true, next: ['/projects/ivms777/'] },
    { path: '/projects/ivms777/', built: true, next: ['/projects/ivms666/'] },
    { path: '/projects/ivms666/', built: true, next: ['/projects/gladius/'] },
    { path: '/projects/gladius/', built: true, next: [] },
  ]);
});
