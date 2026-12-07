import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, beforeEach, mock, test } from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';

const require = createRequire(import.meta.url);
const ROOT = join(import.meta.dirname, '..');
const BASE_URL = 'https://sadensmol.com';
const ORIGIN = BASE_URL;
const SCRIPTS = ['../assets/js/player.js', '../assets/js/music.js'].map((path) => require.resolve(path));
const FAKED_GLOBALS = ['window', 'document', 'sessionStorage', 'navigator', 'history', 'location', 'addEventListener', 'removeEventListener'];
const POLL_TURNS = 50;
const VOID_TAGS = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const PROGRAMMING_METAL = {
  id: 'programming-metal',
  title: 'Programming Metal',
  extension: 'm4a',
  songs: [
    { id: 'sustained-focus', title: 'Sustained Focus' },
    { id: 'planning-with-cc', title: 'Planning with CC' },
    { id: 'vs-code', title: 'VS Code' },
    { id: 'claude-code', title: 'Claude Code' },
    { id: 'codex-fight', title: 'Codex Fight' },
  ],
};
const PROGRAMMING_DARK = {
  id: 'programming-dark',
  title: 'Programming Dark',
  extension: 'm4a',
  songs: [
    { id: 'death-of-opus-5-0', title: 'Death of Opus 5.0', sha256: '262bf7d0b570f57ba05ed5418c7230e5769f00e8bf43676e2b1b1b4964ab00a4' },
    { id: 'dark-luna-6-2', title: 'Dark Luna 6.2', sha256: 'd38ef1f90c2c394ca30e626b771ca3b2859d00259d332c2cc667569baab16f1c' },
  ],
};
const SINGLES = {
  id: 'singles',
  title: 'Singles',
  extension: 'mp3',
  songs: [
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
  ],
};
const ALBUMS = [PROGRAMMING_METAL, PROGRAMMING_DARK, SINGLES];

let work;
let site;
let music;
let originals;
let storage;

before(() => {
  work = mkdtempSync(join(tmpdir(), 'music-programming-dark-test-'));
  site = join(work, 'public');
  execFileSync(
    join(ROOT, 'node_modules', '.bin', 'hugo'),
    ['--source', ROOT, '--destination', site, '--baseURL', `${BASE_URL}/`, '--noBuildLock', '--quiet'],
    { stdio: 'pipe', env: { ...process.env, HUGO_SECURITY_HTTP_URLS: 'none' } },
  );
  music = readFileSync(join(site, 'music', 'index.html'), 'utf8');
});

after(() => rmSync(work, { recursive: true, force: true }));

beforeEach(() => {
  originals = FAKED_GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  storage = new Map();
  mock.method(console, 'warn', () => {});
});

afterEach(() => {
  mock.restoreAll();
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

function attributes(tag) {
  const found = {};
  const body = tag.replace(/^<[a-z0-9]+/i, '').replace(/\/?>$/, '');
  for (const [, name, double, single, bare] of body.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) {
    found[name.toLowerCase()] = decodeEntities(double ?? single ?? bare ?? '');
  }
  return found;
}

function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function hasClass(element, name) {
  return (element.class ?? '').split(/\s+/).includes(name);
}

function textOf(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, '')).trim();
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

function mainOfPage() {
  const found = music.match(/<main\b[\s\S]*<\/main>/);
  assert.ok(found, 'the Music page has no main');
  return found[0];
}

function albumNav() {
  const found = elements(mainOfPage(), 'nav').filter((nav) => hasClass(nav, 'album-nav'));
  assert.equal(found.length, 1, 'album navigation bars on the Music page');
  return found[0];
}

function albumSections() {
  const html = mainOfPage();
  return [...html.matchAll(/<section\s[^>]*>/gi)]
    .map(([open]) => ({ open, at: html.indexOf(open), ...attributes(open) }))
    .filter((section) => hasClass(section, 'album'))
    .map((section) => ({ ...section, html: html.slice(section.at, html.indexOf('</section>', section.at)) }));
}

function albumOf(id) {
  const found = albumSections().filter((section) => section.id === id);
  assert.equal(found.length, 1, `album sections with the id ${id}`);
  return found[0];
}

function rowsOf(section) {
  return [...section.html.matchAll(/<li\s[^>]*class=["']?track["'\s][\s\S]*?<\/li>/gi)].map(([row]) => {
    const parts = [...row.matchAll(/(<(a|span|button)\s[^>]*>)([^<]*)<\/\2>/gi)].map(([, open, , text]) => ({ ...attributes(open), text: decodeEntities(text).trim() }));
    return { id: attributes(row.match(/<li[^>]*>/)[0])['data-track-id'], parts, ...Object.fromEntries(parts.map((part) => [part.class, part])) };
  });
}

// A small DOM: a tree of elements, CSS selectors with descendant and child combinators, events with capture
// and bubbling, attribute reflection and the default action of a hash link.
class FakeTarget {
  listeners = [];

  addEventListener(type, listener, options = {}) {
    const { capture = false, once = false, signal } = typeof options === 'boolean' ? { capture: options } : options;
    if (!listener || signal?.aborted) return;
    if (this.listeners.some((each) => each.type === type && each.listener === listener && each.capture === capture)) return;
    const entry = { type, listener, capture, once };
    this.listeners.push(entry);
    signal?.addEventListener('abort', () => this.removeEntry(entry));
  }

  removeEventListener(type, listener, options = {}) {
    const capture = typeof options === 'boolean' ? options : Boolean(options.capture);
    this.listeners = this.listeners.filter((each) => !(each.type === type && each.listener === listener && each.capture === capture));
  }

  removeEntry(entry) {
    this.listeners = this.listeners.filter((each) => each !== entry);
  }

  get eventParent() {
    return null;
  }

  invoke(event, phase) {
    if (event.stopped) return;
    event.currentTarget = this;
    for (const entry of [...this.listeners]) {
      if (entry.type !== event.type || event.immediateStopped) continue;
      if (phase === 'capture' && !entry.capture) continue;
      if (phase === 'bubble' && entry.capture) continue;
      if (entry.once) this.removeEntry(entry);
      if (typeof entry.listener === 'function') entry.listener.call(this, event);
      else entry.listener.handleEvent(event);
    }
    const handler = this[`on${event.type}`];
    if (phase !== 'capture' && typeof handler === 'function') handler.call(this, event);
  }

  dispatchEvent(source) {
    const event = makeEvent(source.type, { bubbles: source.bubbles, detail: source.detail });
    deliver(this, event);
    return !event.defaultPrevented;
  }
}

function makeEvent(type, init = {}) {
  return {
    type,
    bubbles: init.bubbles ?? false,
    button: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...init,
    target: null,
    currentTarget: null,
    defaultPrevented: false,
    stopped: false,
    immediateStopped: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {
      this.stopped = true;
    },
    stopImmediatePropagation() {
      this.stopped = true;
      this.immediateStopped = true;
    },
  };
}

function deliver(target, event) {
  event.target = target;
  const path = [];
  for (let node = target.eventParent; node; node = node.eventParent) path.unshift(node);
  for (const node of path) node.invoke(event, 'capture');
  target.invoke(event, 'target');
  if (event.bubbles) for (const node of [...path].reverse()) node.invoke(event, 'bubble');
  event.currentTarget = null;
}

const REFLECTED = { ariaCurrent: 'aria-current', ariaPressed: 'aria-pressed', ariaDisabled: 'aria-disabled', ariaLabel: 'aria-label', ariaHidden: 'aria-hidden', id: 'id', className: 'class', title: 'title', type: 'type' };

class FakeElement extends FakeTarget {
  attributes = new Map();
  childList = [];
  parentElement = null;
  ownText = '';

  constructor(tag, attributes = {}, children = []) {
    super();
    this.localName = tag;
    for (const [name, value] of Object.entries(attributes)) {
      if (value !== false && value !== null && value !== undefined) this.attributes.set(name, value === true ? '' : String(value));
    }
    for (const child of children) {
      if (typeof child === 'string') this.ownText += child;
      else this.appendChild(child);
    }
  }

  get tagName() {
    return this.localName.toUpperCase();
  }

  get eventParent() {
    return this.parentElement ?? (this.owner?.documentElement === this ? this.owner : null);
  }

  get children() {
    return [...this.childList];
  }

  get childNodes() {
    return this.children;
  }

  get parentNode() {
    return this.parentElement;
  }

  get firstElementChild() {
    return this.childList[0] ?? null;
  }

  get nextElementSibling() {
    const siblings = this.parentElement?.childList ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }

  get previousElementSibling() {
    const siblings = this.parentElement?.childList ?? [];
    return siblings[siblings.indexOf(this) - 1] ?? null;
  }

  appendChild(child) {
    child.remove();
    child.parentElement = this;
    this.childList.push(child);
    return child;
  }

  append(...children) {
    for (const child of children) {
      if (typeof child === 'string') this.ownText += child;
      else this.appendChild(child);
    }
  }

  replaceChildren(...children) {
    for (const child of this.children) child.remove();
    this.ownText = '';
    this.append(...children);
  }

  remove() {
    if (!this.parentElement) return;
    this.parentElement.childList = this.parentElement.childList.filter((each) => each !== this);
    this.parentElement = null;
  }

  contains(other) {
    for (let node = other; node; node = node.parentElement) if (node === this) return true;
    return false;
  }

  getAttribute(name) {
    return this.attributes.get(name.toLowerCase()) ?? null;
  }

  hasAttribute(name) {
    return this.attributes.has(name.toLowerCase());
  }

  setAttribute(name, value) {
    this.attributes.set(name.toLowerCase(), String(value));
  }

  removeAttribute(name) {
    this.attributes.delete(name.toLowerCase());
  }

  toggleAttribute(name, force) {
    const on = force ?? !this.hasAttribute(name);
    if (on) this.setAttribute(name, '');
    else this.removeAttribute(name);
    return on;
  }

  get hidden() {
    return this.hasAttribute('hidden');
  }

  set hidden(value) {
    this.toggleAttribute('hidden', Boolean(value));
  }

  get disabled() {
    return this.hasAttribute('disabled');
  }

  set disabled(value) {
    this.toggleAttribute('disabled', Boolean(value));
  }

  get classList() {
    const names = () => (this.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
    const write = (list) => this.setAttribute('class', list.join(' '));
    return {
      contains: (name) => names().includes(name),
      add: (...added) => write([...new Set([...names(), ...added])]),
      remove: (...removed) => write(names().filter((name) => !removed.includes(name))),
      toggle: (name, force) => {
        const on = force ?? !names().includes(name);
        write(on ? [...new Set([...names(), name])] : names().filter((each) => each !== name));
        return on;
      },
    };
  }

  get dataset() {
    const attribute = (key) => `data-${String(key).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    return new Proxy({}, {
      get: (_, key) => this.getAttribute(attribute(key)) ?? undefined,
      set: (_, key, value) => {
        this.setAttribute(attribute(key), value);
        return true;
      },
      has: (_, key) => this.hasAttribute(attribute(key)),
      deleteProperty: (_, key) => {
        this.removeAttribute(attribute(key));
        return true;
      },
    });
  }

  get textContent() {
    return this.ownText + this.childList.map((child) => child.textContent).join('');
  }

  set textContent(value) {
    for (const child of this.children) child.remove();
    this.ownText = value === null || value === undefined ? '' : String(value);
  }

  get innerHTML() {
    throw new Error('the fake DOM of this test has no innerHTML');
  }

  set innerHTML(_) {
    throw new Error('the fake DOM of this test has no innerHTML');
  }

  get url() {
    const href = this.getAttribute('href');
    return href === null ? null : new URL(href, globalThis.window?.location?.href ?? ORIGIN);
  }

  get href() {
    return this.url?.href ?? '';
  }

  get pathname() {
    return this.url?.pathname ?? '';
  }

  get search() {
    return this.url?.search ?? '';
  }

  get hash() {
    return this.url?.hash ?? '';
  }

  get origin() {
    return this.url?.origin ?? '';
  }

  get protocol() {
    return this.url?.protocol ?? '';
  }

  matches(selector) {
    return parseSelectorList(selector).some((complex) => matchesComplex(this, complex, complex.length - 1));
  }

  closest(selector) {
    for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node;
    return null;
  }

  descendants() {
    return this.childList.flatMap((child) => [child, ...child.descendants()]);
  }

  querySelectorAll(selector) {
    const list = parseSelectorList(selector);
    return this.descendants().filter((node) => list.some((complex) => matchesComplex(node, complex, complex.length - 1)));
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  click() {
    if (this.disabled && this.localName === 'button') return;
    const event = makeEvent('click', { bubbles: true });
    deliver(this, event);
    const link = this.closest('a[href]');
    if (!event.defaultPrevented && link && link.getAttribute('href').startsWith('#')) globalThis.window.followHash(link.getAttribute('href'));
  }

  focus() {}

  blur() {}

  scrollIntoView() {}
}

for (const [property, attribute] of Object.entries(REFLECTED)) {
  Object.defineProperty(FakeElement.prototype, property, {
    get() {
      return this.getAttribute(attribute) ?? (property.startsWith('aria') ? null : '');
    },
    set(value) {
      if (value === null || value === undefined) this.removeAttribute(attribute);
      else this.setAttribute(attribute, value);
    },
  });
}

// Like a real audio element: the events come after the call that causes them, and an ended song is paused.
class FakeAudio extends FakeElement {
  paused = true;
  position = 0;
  loaded = false;
  refusesPlay = false;

  constructor() {
    super('audio', { controls: true });
  }

  get src() {
    return this.hasAttribute('src') ? new URL(this.getAttribute('src'), ORIGIN).href : '';
  }

  set src(value) {
    this.setAttribute('src', value);
  }

  setAttribute(name, value) {
    super.setAttribute(name, value);
    if (name === 'src') this.load();
  }

  get currentSrc() {
    return this.loaded ? this.src : '';
  }

  get currentTime() {
    return this.position;
  }

  set currentTime(value) {
    if (!Number.isFinite(value)) throw new TypeError('currentTime must be finite');
    this.position = Math.max(0, value);
  }

  get ended() {
    return false;
  }

  fire(type) {
    deliver(this, makeEvent(type));
  }

  fireLater(type) {
    queueMicrotask(() => this.fire(type));
  }

  load() {
    if (this.loaded) this.fireLater('emptied');
    this.loaded = this.hasAttribute('src');
    this.paused = true;
    this.position = 0;
  }

  play() {
    if (this.refusesPlay || !this.hasAttribute('src')) return Promise.reject(new DOMException('refused', 'NotAllowedError'));
    if (this.paused) this.fireLater('play');
    this.paused = false;
    return Promise.resolve();
  }

  pause() {
    if (!this.paused) this.fireLater('pause');
    this.paused = true;
  }

  finish() {
    this.paused = true;
    this.fire('pause');
    this.fire('ended');
  }
}

function splitTop(text, separator) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(' || char === '[') depth++;
    else if (char === ')' || char === ']') depth--;
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

const selectorCache = new Map();

function parseSelectorList(text) {
  if (!selectorCache.has(text)) selectorCache.set(text, splitTop(text, ',').map(parseComplex));
  return selectorCache.get(text);
}

function parseComplex(text) {
  const parts = [];
  let combinator = null;
  let rest = text.trim();
  while (rest) {
    const [compound, length] = parseCompound(rest, text);
    parts.push({ combinator, compound });
    rest = rest.slice(length);
    const gap = /^\s*([>+~])?\s*/.exec(rest);
    if (gap[1] === '+' || gap[1] === '~') throw new Error(`the fake DOM does not support the selector "${text}"`);
    combinator = gap[1] ?? ' ';
    rest = rest.slice(gap[0].length);
  }
  return parts;
}

function parseCompound(text, whole) {
  const compound = { tag: null, ids: [], classes: [], attributes: [], nots: [] };
  let index = 0;
  const tag = /^(\*|[a-zA-Z][\w-]*)/.exec(text);
  if (tag) {
    compound.tag = tag[1] === '*' ? null : tag[1].toLowerCase();
    index = tag[0].length;
  }
  while (index < text.length && !/[\s>+~]/.test(text[index])) {
    const rest = text.slice(index);
    let found;
    if ((found = /^#([\w-]+)/.exec(rest))) compound.ids.push(found[1]);
    else if ((found = /^\.([\w-]+)/.exec(rest))) compound.classes.push(found[1]);
    else if ((found = /^\[\s*([\w:-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+))\s*)?\]/.exec(rest))) {
      compound.attributes.push({ name: found[1].toLowerCase(), operator: found[2] ?? null, value: found[3] ?? found[4] ?? found[5] ?? '' });
    } else if ((found = /^:not\(/.exec(rest))) {
      let depth = 1;
      let end = found[0].length;
      while (end < rest.length && depth > 0) {
        if (rest[end] === '(') depth++;
        if (rest[end] === ')') depth--;
        end++;
      }
      compound.nots.push(parseSelectorList(rest.slice(found[0].length, end - 1)));
      found = [rest.slice(0, end)];
    } else throw new Error(`the fake DOM does not support the selector "${whole}"`);
    index += found[0].length;
  }
  return [compound, index];
}

function matchesAttribute(element, { name, operator, value }) {
  const actual = element.getAttribute(name);
  if (actual === null) return false;
  switch (operator) {
    case null:
      return true;
    case '=':
      return actual === value;
    case '~=':
      return actual.split(/\s+/).includes(value);
    case '^=':
      return value !== '' && actual.startsWith(value);
    case '$=':
      return value !== '' && actual.endsWith(value);
    case '*=':
      return value !== '' && actual.includes(value);
    case '|=':
      return actual === value || actual.startsWith(`${value}-`);
  }
  return false;
}

function matchesCompound(element, compound) {
  if (compound.tag && element.localName !== compound.tag) return false;
  if (compound.ids.some((id) => element.getAttribute('id') !== id)) return false;
  if (compound.classes.some((name) => !element.classList.contains(name))) return false;
  if (!compound.attributes.every((attribute) => matchesAttribute(element, attribute))) return false;
  return compound.nots.every((list) => !list.some((complex) => matchesComplex(element, complex, complex.length - 1)));
}

function matchesComplex(element, parts, index) {
  if (!matchesCompound(element, parts[index].compound)) return false;
  if (index === 0) return true;
  if (parts[index].combinator === '>') return Boolean(element.parentElement) && matchesComplex(element.parentElement, parts, index - 1);
  for (let node = element.parentElement; node; node = node.parentElement) if (matchesComplex(node, parts, index - 1)) return true;
  return false;
}

function h(tag, attributes = {}, ...children) {
  return new FakeElement(tag, attributes, children.flat());
}

// The article of the built Music page as a fake DOM tree, so the scripts run on the real markup.
function builtArticle() {
  const found = mainOfPage().match(/<article\b[\s\S]*<\/article>/);
  assert.ok(found, 'the Music page has no article');
  const holder = h('div');
  const open = [holder];
  for (const [, comment, tag, text] of found[0].matchAll(/(<!--[\s\S]*?-->)|(<[^>]*>)|([^<]+)/g)) {
    if (comment) continue;
    const parent = open.at(-1);
    if (text !== undefined) {
      parent.append(decodeEntities(text));
      continue;
    }
    const closing = /^<\/([a-z0-9]+)/i.exec(tag);
    if (closing) {
      assert.equal(parent.localName, closing[1].toLowerCase(), `the Music page closes ${closing[1]} inside ${parent.localName}`);
      open.pop();
      continue;
    }
    const name = /^<([a-z0-9]+)/i.exec(tag)[1].toLowerCase();
    const element = new FakeElement(name, attributes(tag));
    parent.appendChild(element);
    if (!VOID_TAGS.has(name) && !tag.endsWith('/>')) open.push(element);
  }
  return holder.firstElementChild;
}

function openPage(url) {
  const audio = new FakeAudio();
  const player = h('div', { id: 'player', class: 'player', hidden: true }, h('span', { class: 'player-title' }), audio, h('button', { type: 'button', class: 'player-close', 'aria-label': 'Close the player' }));
  const content = h('main', {}, builtArticle());
  const body = h('body', { id: 'top' }, h('header', {}, player), content);
  const root = h('html', {}, h('head'), body);

  const window = new FakeTarget();
  let address = new URL(url, ORIGIN);
  const location = new Proxy({}, {
    get: (_, key) => {
      if (key === 'assign' || key === 'replace') return (next) => (address = new URL(next, address));
      if (key === 'reload') return () => {};
      if (key === 'toString' || key === Symbol.toPrimitive) return () => address.href;
      return address[key];
    },
    set: (_, key, value) => {
      if (key === 'hash') window.followHash(String(value).startsWith('#') ? String(value) : `#${value}`);
      else address[key] = value;
      return true;
    },
  });
  Object.defineProperty(window, 'location', { get: () => location, set: (next) => (address = new URL(String(next), address)) });
  window.scrollTo = () => {};
  window.followHash = (hash) => {
    const next = new URL(hash, address);
    if (next.href === address.href) return;
    address = next;
    history.state = null;
    deliver(window, makeEvent('popstate'));
    queueMicrotask(() => deliver(window, makeEvent('hashchange')));
  };
  const history = {
    state: null,
    pushState(state, _title, next = address.href) {
      this.state = state;
      address = new URL(next, address);
    },
    replaceState(state, _title, next = address.href) {
      this.state = state;
      address = new URL(next, address);
    },
  };
  const document = new FakeTarget();
  Object.assign(document, {
    documentElement: root,
    body,
    getElementById: (id) => [root, ...root.descendants()].find((node) => node.getAttribute('id') === id) ?? null,
    querySelectorAll: (selector) => [root, ...root.descendants()].filter((node) => node.matches(selector)),
    querySelector: (selector) => document.querySelectorAll(selector)[0] ?? null,
    createElement: (tag) => new FakeElement(tag.toLowerCase()),
  });
  Object.defineProperty(document, 'eventParent', { get: () => window });
  for (const node of [root, ...root.descendants()]) node.owner = document;
  const sessionStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  };
  Object.assign(window, { document, history, sessionStorage, navigator: {}, window });
  const globals = {
    window,
    document,
    sessionStorage,
    navigator: {},
    history,
    location,
    addEventListener: window.addEventListener.bind(window),
    removeEventListener: window.removeEventListener.bind(window),
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { configurable: true, value });
  for (const script of SCRIPTS) {
    delete require.cache[script];
    require(script);
  }

  return {
    albums: () => content.querySelectorAll('section.album'),
    entries: () => content.querySelectorAll('nav.album-nav a'),
    playing: () => (!audio.paused && !player.hidden && audio.hasAttribute('src') ? decodeURIComponent(new URL(audio.getAttribute('src'), ORIGIN).pathname) : null),
  };
}

function shown(page) {
  return page.albums().filter((section) => !section.hidden).map((section) => section.getAttribute('id'));
}

function current(page) {
  return page.entries().filter((entry) => ![null, 'false'].includes(entry.getAttribute('aria-current'))).map((entry) => entry.getAttribute('href'));
}

async function view(page) {
  for (let turn = 0; turn < POLL_TURNS && (shown(page).length !== 1 || page.playing() === null); turn++) await nextTurn();
  return { shown: shown(page), current: current(page), playing: page.playing() };
}

test('AC1 the album bar lists Programming Metal, Programming Dark and Singles in this order', () => {
  const entries = elements(albumNav().html, 'a');

  assert.deepEqual(
    entries.map((entry) => [entry.text, addressOf(entry.href)]),
    ALBUMS.map(({ id, title }) => [title, `/music/#${id}`]),
  );
});

test('AC2 Programming Dark has one section inside the playlist with its title and hidden album buttons', () => {
  const section = albumOf(PROGRAMMING_DARK.id);
  const playlist = mainOfPage().search(/<section\s[^>]*class=["']?playlist["'\s>]/i);
  const buttons = elements(section.html, 'button').filter((button) => !hasClass(button, 'track-toggle'));

  assert.deepEqual(
    {
      album: [section['data-album-id'], 'hidden' in section],
      insidePlaylist: playlist >= 0 && section.at > playlist,
      title: elements(section.html, 'h2').filter((heading) => hasClass(heading, 'album-title')).map((heading) => heading.text),
      buttons: buttons.map((button) => [button.class, button.type, button.text, 'hidden' in button, button['aria-pressed'] ?? null]),
    },
    {
      album: [PROGRAMMING_DARK.id, false],
      insidePlaylist: true,
      title: [PROGRAMMING_DARK.title],
      buttons: [
        ['album-play', 'button', 'Play album', true, null],
        ['album-stop', 'button', 'Stop', true, null],
        ['album-shuffle', 'button', 'Shuffle', true, 'false'],
      ],
    },
  );
});

test('AC3 Programming Dark lists Death of Opus 5.0 as Track 1 and Dark Luna 6.2 as Track 2', () => {
  const rows = rowsOf(albumOf(PROGRAMMING_DARK.id));

  assert.deepEqual(
    rows.map((row) => [row.id, row['track-play']?.text, row['track-number']?.text]),
    [
      ['death-of-opus-5-0', 'Death of Opus 5.0', 'Track 1'],
      ['dark-luna-6-2', 'Dark Luna 6.2', 'Track 2'],
    ],
  );
});

test('AC4 the site publishes both new songs as their title with .m4a and the bytes of their attachments', () => {
  const found = PROGRAMMING_DARK.songs.map(({ title }) => {
    const path = join(site, 'music', `${title}.m4a`);
    return existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : `music/${title}.m4a is not published`;
  });

  assert.deepEqual(found, PROGRAMMING_DARK.songs.map(({ sha256 }) => sha256));
});

test('AC5 each Programming Dark row has the play toggle, title link, number, Download link and Share link', () => {
  const rows = rowsOf(albumOf(PROGRAMMING_DARK.id));

  assert.deepEqual(
    rows.map((row) => ({
      id: row.id,
      parts: row.parts.map((part) => part.class),
      toggle: [row['track-toggle']?.type, 'hidden' in (row['track-toggle'] ?? {}), row['track-toggle']?.['aria-label']],
      play: addressOf(row['track-play']?.href ?? ''),
      download: [addressOf(row['track-download']?.href ?? ''), 'download' in (row['track-download'] ?? {}), row['track-download']?.text],
      share: [addressOf(row['track-share']?.href ?? ''), row['track-share']?.text],
    })),
    PROGRAMMING_DARK.songs.map(({ id, title }) => ({
      id,
      parts: ['track-toggle', 'track-play', 'track-number', 'track-download', 'track-share'],
      toggle: ['button', true, `Play ${title}`],
      play: `/music/${title}.m4a`,
      download: [`/music/${title}.m4a`, true, 'Download'],
      share: [`/music/?play=${id}`, 'Share'],
    })),
  );
});

test('AC6 the page keeps Programming Metal first and Singles last with their songs, ids, files and share links', () => {
  const found = albumSections().map((section) => ({
    album: section.id,
    rows: rowsOf(section).map((row) => [row.id, row['track-play']?.text, row['track-number']?.text, addressOf(row['track-play']?.href ?? ''), addressOf(row['track-share']?.href ?? '')]),
  }));

  assert.deepEqual(
    found,
    ALBUMS.map(({ id, extension, songs }) => ({
      album: id,
      rows: songs.map((song, index) => [song.id, song.title, `Track ${index + 1}`, `/music/${song.title}.${song.extension ?? extension}`, `/music/?play=${song.id}`]),
    })),
  );
});

test('AC7 the album address of Programming Dark shows only Programming Dark and marks its entry', async () => {
  const page = openPage('/music/#programming-dark');
  for (let turn = 0; turn < POLL_TURNS && shown(page).length !== 1; turn++) await nextTurn();

  assert.deepEqual({ shown: shown(page), current: current(page) }, { shown: ['programming-dark'], current: ['#programming-dark'] });
});

test('AC7 the share link of Death of Opus 5.0 shows Programming Dark and starts that song', async () => {
  const page = openPage('/music/?play=death-of-opus-5-0');

  assert.deepEqual(await view(page), { shown: ['programming-dark'], current: ['#programming-dark'], playing: '/music/Death of Opus 5.0.m4a' });
});

test('AC7 the share link of the last song Dark Luna 6.2 shows Programming Dark and starts that song', async () => {
  const page = openPage('/music/?play=dark-luna-6-2');

  assert.deepEqual(await view(page), { shown: ['programming-dark'], current: ['#programming-dark'], playing: '/music/Dark Luna 6.2.m4a' });
});

test('TECH-93 the share link of Буханочка shows Singles and starts that song', async () => {
  const page = openPage('/music/?play=bukhanochka');

  assert.deepEqual(await view(page), { shown: ['singles'], current: ['#singles'], playing: '/music/Буханочка.m4a' });
});

test('TECH-93 the share link of the last song каникулы с режиссёром shows Singles and starts that song', async () => {
  const page = openPage('/music/?play=kanikuly-s-rezhissyorom');

  assert.deepEqual(await view(page), { shown: ['singles'], current: ['#singles'], playing: '/music/каникулы с режиссёром.mp3' });
});
