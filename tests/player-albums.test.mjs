import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';

const require = createRequire(import.meta.url);
const SCRIPTS = ['../assets/js/player.js', '../assets/js/music.js'].map((path) => require.resolve(path));
const ORIGIN = 'https://sadensmol.com';
const KEY = 'player';
const FAKED_GLOBALS = ['window', 'document', 'sessionStorage', 'navigator', 'history', 'location', 'addEventListener', 'removeEventListener'];
const POLL_TURNS = 50;
const FIRST_ALBUM = {
  id: 'first-album',
  title: 'First album',
  songs: [
    { id: 'a1', title: 'A one', href: '/music/a1.m4a' },
    { id: 'a2', title: 'A two', href: '/music/a2.m4a' },
    { id: 'a3', title: 'A three', href: '/music/a3.m4a' },
  ],
};
const SECOND_ALBUM = {
  id: 'second-album',
  title: 'Second album',
  songs: [
    { id: 'b1', title: 'B one', href: '/music/b1.mp3' },
    { id: 'b2', title: 'B two', href: '/music/b2.mp3' },
  ],
};
const ALBUMS = [FIRST_ALBUM, SECOND_ALBUM];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];
const ROUNDS = 4;

let originals;
let storage;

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

function rowOf(song) {
  return h(
    'li',
    { class: 'track', 'data-track-id': song.id },
    h('button', { type: 'button', class: 'track-toggle', hidden: true, 'aria-label': `Play ${song.title}` }),
    h('a', { class: 'track-play', href: song.href }, song.title),
    h('span', { class: 'track-number' }, `Track ${song.number}`),
    h('a', { class: 'track-download', href: song.href, download: true }, 'Download'),
    h('a', { class: 'track-share', href: `/music/?play=${song.id}` }, 'Share'),
  );
}

// The markup contract of PLAN.md S3.
function musicArticle(albums) {
  return h(
    'article',
    {},
    h('h1', {}, 'Music'),
    h('nav', { class: 'album-nav', 'aria-label': 'Albums' }, albums.map((album) => h('a', { href: `#${album.id}` }, album.title))),
    h(
      'section',
      { class: 'playlist' },
      albums.map((album) =>
        h(
          'section',
          { class: 'album', id: album.id, 'data-album-id': album.id },
          h('h2', { class: 'album-title' }, album.title),
          h('button', { type: 'button', class: 'album-play', hidden: true }, 'Play album'),
          h('button', { type: 'button', class: 'album-stop', hidden: true }, 'Stop'),
          h('button', { type: 'button', class: 'album-shuffle', hidden: true, 'aria-pressed': 'false' }, 'Shuffle'),
          h('ol', { class: 'track-list' }, album.songs.map((song, index) => rowOf({ ...song, number: index + 1 }))),
        ),
      ),
    ),
  );
}

function postArticle() {
  return h('article', {}, h('h1', {}, 'A post'), h('p', {}, 'Some text'));
}

function openPage({ url = '/music/', albums = ALBUMS, article = musicArticle(albums), refusesPlay = false } = {}) {
  const audio = new FakeAudio();
  audio.refusesPlay = refusesPlay;
  const player = h('div', { id: 'player', class: 'player', hidden: true }, h('span', { class: 'player-title' }), audio, h('button', { type: 'button', class: 'player-close', 'aria-label': 'Close the player' }));
  const main = h('main', {}, article);
  const body = h('body', { id: 'top' }, h('header', {}, player), main);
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
  // Like a browser: a fragment navigation adds an entry without a state, fires popstate, then hashchange.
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
  root.owner = document;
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

  const songs = albums.flatMap((album) => album.songs);
  const buttonOf = (albumId, name) => {
    const button = main.querySelector(`#${albumId} .album-${name}`);
    assert.ok(button, `album ${albumId} has no ${name} button`);
    return button;
  };
  const linkOf = (songId) => {
    const link = main.querySelector(`[data-track-id="${songId}"] .track-play`);
    assert.ok(link, `no row for ${songId}`);
    return link;
  };
  const page = {
    audio,
    player,
    window,
    buttonOf,
    linkOf,
    toggleOf: (songId) => main.querySelector(`[data-track-id="${songId}"] .track-toggle`),
    current() {
      if (!audio.hasAttribute('src')) return null;
      const path = new URL(audio.getAttribute('src'), ORIGIN).pathname;
      return songs.find((song) => song.href === path)?.id ?? path;
    },
    playing() {
      return !audio.paused && !player.hidden ? page.current() : null;
    },
    async settle() {
      for (let turn = 0; turn < POLL_TURNS && page.playing() === null; turn++) await nextTurn();
      return page.playing();
    },
    async end() {
      audio.finish();
      return page.settle();
    },
    async sequence(count) {
      const played = [await page.settle()];
      while (played.length < count) played.push(await page.end());
      return played;
    },
    leave() {
      deliver(window, makeEvent('pagehide', { persisted: true }));
    },
    swap(nextArticle, nextUrl) {
      main.replaceChildren(nextArticle);
      for (const node of nextArticle.descendants()) node.owner = document;
      history.pushState({}, '', nextUrl);
      deliver(window, makeEvent('page:load'));
    },
  };
  return page;
}

function idsOf(album) {
  return album.songs.map((song) => song.id);
}

function isInactive(button) {
  return button.hidden || button.disabled || button.getAttribute('aria-disabled') === 'true';
}

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let next = state;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function inOrderFrom(album, first, count) {
  const ids = idsOf(album);
  const start = ids.indexOf(first);
  return Array.from({ length: count }, (_, index) => ids[(start + index) % ids.length]);
}

test('AC6 Play album plays its songs in order and starts again after the last song', async () => {
  const page = openPage();
  const play = page.buttonOf(SECOND_ALBUM.id, 'play');
  assert.equal(play.hidden, false, 'the script shows the Play album button');

  play.click();

  assert.deepEqual(await page.sequence(5), ['b1', 'b2', 'b1', 'b2', 'b1']);
});

test('AC6 Play album during a song of another album plays only its own songs', async () => {
  const page = openPage();
  page.linkOf('a2').click();
  assert.equal(await page.settle(), 'a2');

  page.buttonOf(SECOND_ALBUM.id, 'play').click();

  assert.deepEqual(await page.sequence(4), ['b1', 'b2', 'b1', 'b2']);
});

test('AC7 Stop ends the album like the close button of the bar', async () => {
  const page = openPage();
  page.buttonOf(FIRST_ALBUM.id, 'play').click();
  assert.deepEqual(await page.sequence(2), ['a1', 'a2']);
  const stop = page.buttonOf(FIRST_ALBUM.id, 'stop');
  assert.equal(isInactive(stop), false, 'Stop is active while a song of its album is loaded');

  stop.click();
  await nextTurn();

  assert.deepEqual(
    { paused: page.audio.paused, src: page.audio.hasAttribute('src'), hidden: page.player.hidden, marked: page.linkOf('a2').getAttribute('aria-current') },
    { paused: true, src: false, hidden: true, marked: null },
  );
  page.leave();
  assert.equal(storage.has(KEY), false);
});

test('AC7 a stopped restored song does not return on the next page', async () => {
  storage.set(KEY, JSON.stringify({ src: '/music/a1.m4a', title: 'A one', time: 12, playing: true }));
  const page = openPage();
  assert.equal(await page.settle(), 'a1');

  page.buttonOf(FIRST_ALBUM.id, 'stop').click();
  await nextTurn();
  assert.equal(page.audio.hasAttribute('src'), false, 'Stop unloads the restored song');
  page.leave();

  const next = openPage();
  await nextTurn();
  assert.deepEqual({ hidden: next.player.hidden, src: next.audio.hasAttribute('src') }, { hidden: true, src: false });
});

test('AC7 Stop of another album is inactive and does not stop the song', async () => {
  const page = openPage();
  page.buttonOf(FIRST_ALBUM.id, 'play').click();
  assert.equal(await page.settle(), 'a1');
  const otherStop = page.buttonOf(SECOND_ALBUM.id, 'stop');

  assert.equal(isInactive(otherStop), true, 'Stop of an album without the loaded song is inactive');
  otherStop.click();
  await nextTurn();

  assert.equal(page.playing(), 'a1');
  assert.equal(await page.end(), 'a2');
});

test('AC8 Shuffle shows its state and each album keeps its own', () => {
  const page = openPage();
  const first = page.buttonOf(FIRST_ALBUM.id, 'shuffle');
  const second = page.buttonOf(SECOND_ALBUM.id, 'shuffle');
  assert.equal(first.hidden, false, 'the script shows the Shuffle toggle');

  first.click();
  const on = [first.getAttribute('aria-pressed'), second.getAttribute('aria-pressed')];
  first.click();
  const off = [first.getAttribute('aria-pressed'), second.getAttribute('aria-pressed')];

  assert.deepEqual({ on, off }, { on: ['true', 'false'], off: ['false', 'false'] });
});

test('AC8 with Shuffle on each round plays every song of the album once and never one song twice in a row', async () => {
  const problems = [];
  let differsFromOrder = false;
  for (const album of ALBUMS) {
    for (const seed of SEEDS) {
      mock.method(Math, 'random', seeded(seed));
      const page = openPage();
      page.buttonOf(album.id, 'shuffle').click();
      page.buttonOf(album.id, 'play').click();

      const played = await page.sequence(album.songs.length * ROUNDS);
      mock.restoreAll();
      mock.method(console, 'warn', () => {});

      const label = `${album.id} seed ${seed}: ${played.join(',')}`;
      for (let round = 0; round < ROUNDS; round++) {
        const songs = played.slice(round * album.songs.length, (round + 1) * album.songs.length);
        if ([...songs].sort().join() !== [...idsOf(album)].sort().join()) problems.push(`${label}: round ${round + 1} is not each song once`);
      }
      if (played.some((song, index) => index > 0 && song === played[index - 1])) problems.push(`${label}: a song plays twice in a row`);
      if (played.join() !== inOrderFrom(album, album.songs[0].id, played.length).join()) differsFromOrder = true;
    }
  }

  assert.deepEqual(problems, []);
  assert.equal(differsFromOrder, true, 'with Shuffle on, some seed gives an order other than the album order');
});

test('AC8 Shuffle turned off during a song makes the next song the next one in order', async () => {
  mock.method(Math, 'random', seeded(7));
  const page = openPage();
  page.buttonOf(FIRST_ALBUM.id, 'shuffle').click();
  page.buttonOf(FIRST_ALBUM.id, 'play').click();
  const first = await page.settle();
  assert.ok(idsOf(FIRST_ALBUM).includes(first), `the first song ${first} is a song of the album`);

  page.buttonOf(FIRST_ALBUM.id, 'shuffle').click();

  assert.deepEqual([first, await page.end(), await page.end()], inOrderFrom(FIRST_ALBUM, first, 3));
});

test('AC9 a click on a song plays it and continues with the next song of its album', async () => {
  const page = openPage();

  page.linkOf('a3').click();

  assert.deepEqual(await page.sequence(3), ['a3', 'a1', 'a2']);
});

test('AC9 a row toggle with Shuffle on continues with another song of the same album', async () => {
  mock.method(Math, 'random', seeded(11));
  const page = openPage();
  page.buttonOf(SECOND_ALBUM.id, 'shuffle').click();

  page.toggleOf('b2').click();

  assert.deepEqual(await page.sequence(3), ['b2', 'b1', 'b2']);
});

test('AC10 the album keeps playing after the visitor opens another page in place', async () => {
  const page = openPage();
  page.buttonOf(SECOND_ALBUM.id, 'play').click();
  assert.equal(await page.settle(), 'b1');

  page.swap(postArticle(), '/posts/a-post/');

  assert.deepEqual([await page.end(), await page.end()], ['b2', 'b1']);
});

test('AC10 a share link starts its song and continues in its album', async () => {
  const page = openPage({ url: '/music/?play=b2' });

  assert.deepEqual(await page.sequence(3), ['b2', 'b1', 'b2']);
});
