import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';

const require = createRequire(import.meta.url);
const SCRIPTS = ['../assets/js/player.js', '../assets/js/music.js'].map((path) => require.resolve(path));
const ORIGIN = 'https://sadensmol.com';
const FAKED_GLOBALS = ['window', 'document', 'sessionStorage', 'navigator', 'history', 'location', 'addEventListener', 'removeEventListener'];
const POLL_TURNS = 50;
const PLAYER_KEY = 'player';
const SAVED_SCROLL = 640;
const PROGRAMMING_METAL = {
  id: 'programming-metal',
  title: 'Programming Metal',
  songs: [
    { id: 'sustained-focus', title: 'Sustained Focus', href: '/music/Sustained%20Focus.m4a' },
    { id: 'vs-code', title: 'VS Code', href: '/music/VS%20Code.m4a' },
  ],
};
const PROGRAMMING_DARK = {
  id: 'programming-dark',
  title: 'Programming Dark',
  songs: [
    { id: 'death-of-opus-5-0', title: 'Death of Opus 5.0', href: '/music/Death%20of%20Opus%205.0.m4a' },
    { id: 'dark-luna-6-2', title: 'Dark Luna 6.2', href: '/music/Dark%20Luna%206.2.m4a' },
  ],
};
const SINGLES = {
  id: 'singles',
  title: 'Singles',
  songs: [
    { id: 'ded-moroz-idet', title: 'Дед Мороз идет!', href: '/music/%D0%94%D0%B5%D0%B4.mp3' },
    { id: 'belyi-kot-belyash', title: 'Белый кот Беляш', href: '/music/%D0%91%D0%B5%D0%BB.mp3' },
  ],
};
const ALBUMS = [PROGRAMMING_METAL, PROGRAMMING_DARK, SINGLES];
const DARK_SONG = PROGRAMMING_DARK.songs[1];
const SINGLES_SONG = SINGLES.songs[1];
const POST_SONG = { id: 'post-song', title: 'A post song', href: '/music/A%20post%20song.mp3' };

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
    albums: () => main.querySelectorAll('section.album'),
    entries: () => main.querySelectorAll('nav.album-nav a'),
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
    swap(nextArticle, nextUrl, state = {}) {
      main.replaceChildren(nextArticle);
      for (const node of nextArticle.descendants()) node.owner = document;
      history.pushState(state, '', nextUrl);
      deliver(window, makeEvent('page:load'));
    },
  };
  return page;
}

function shown(page) {
  return page.albums().filter((section) => !section.hidden).map((section) => section.getAttribute('id'));
}

function current(page) {
  return page.entries().filter((entry) => ![null, 'false'].includes(entry.getAttribute('aria-current'))).map((entry) => entry.getAttribute('href'));
}

async function view(page) {
  for (let turn = 0; turn < POLL_TURNS && shown(page).length !== 1; turn++) await nextTurn();
  return { shown: shown(page), current: current(page) };
}

async function viewAfterChange(page, before) {
  for (let turn = 0; turn < POLL_TURNS && shown(page).join() === before.join(); turn++) await nextTurn();
  return view(page);
}

function keep(song, playing) {
  storage.set(PLAYER_KEY, JSON.stringify({ src: song.href, title: song.title, time: 0, playing }));
}

function postWithSong() {
  return h('article', {}, h('h1', {}, 'A post'), h('a', { class: 'track-play', href: POST_SONG.href }, POST_SONG.title));
}

function recordScrolls(page) {
  const scrolls = [];
  mock.method(FakeElement.prototype, 'scrollIntoView', function (options) {
    scrolls.push({ row: this.closest('.track')?.getAttribute('data-track-id') ?? this.getAttribute('id'), block: options?.block ?? null, shown: shown(page) });
  });
  return scrolls;
}

// The visitor starts a song of Programming Dark on its album, opens a post in place, and comes back by the menu link.
async function listenAndReturn({ paused = false, state = {}, beforeReturn = () => {} } = {}) {
  const page = openPage({ url: `/music/#${PROGRAMMING_DARK.id}` });
  page.linkOf(DARK_SONG.id).click();
  assert.equal(await page.settle(), DARK_SONG.id, 'the song of Programming Dark plays');
  if (paused) page.audio.pause();
  page.swap(postArticle(), '/posts/a-post/');
  beforeReturn(page);
  page.swap(musicArticle(ALBUMS), '/music/', state);
  return page;
}

test('AC1 the Music menu link after a post shows the album of the playing song', async () => {
  const page = await listenAndReturn();

  assert.deepEqual(await view(page), { shown: [PROGRAMMING_DARK.id], current: [`#${PROGRAMMING_DARK.id}`] });
  assert.equal(page.playing(), DARK_SONG.id, 'the song still plays');
});

test('AC2 the Music menu link after a post shows the album of the paused song', async () => {
  const page = await listenAndReturn({ paused: true });

  assert.deepEqual(await view(page), { shown: [PROGRAMMING_DARK.id], current: [`#${PROGRAMMING_DARK.id}`] });
  assert.equal(page.audio.paused, true, 'the song stays paused');
});

test('AC3 the row of the song in the player is marked current and scrolled into view only as far as needed', async () => {
  let scrolls = [];
  const page = await listenAndReturn({ beforeReturn: (each) => (scrolls = recordScrolls(each)) });
  await view(page);

  assert.equal(page.linkOf(DARK_SONG.id).getAttribute('aria-current'), 'true');
  assert.deepEqual(scrolls, [{ row: DARK_SONG.id, block: 'nearest', shown: [PROGRAMMING_DARK.id] }]);
});

test('AC4 a full load of /music/ with a kept song shows the album of that song', async () => {
  keep(SINGLES_SONG, true);

  const page = openPage({ url: '/music/' });

  assert.deepEqual(await view(page), { shown: [SINGLES.id], current: [`#${SINGLES.id}`] });
});

test('AC5 a click on the Singles tab shows Singles over the album of the song in the player', async () => {
  const page = await listenAndReturn();
  const before = await view(page);
  assert.deepEqual(before.shown, [PROGRAMMING_DARK.id], 'the page opens on the album of the song in the player');

  page.entries().find((entry) => entry.getAttribute('href') === `#${SINGLES.id}`).click();

  assert.deepEqual(await viewAfterChange(page, before.shown), { shown: [SINGLES.id], current: [`#${SINGLES.id}`] });
  assert.equal(page.playing(), DARK_SONG.id, 'the song in the player does not change');
});

test('AC5 an unknown album in the address falls back to the album of the song in the player', async () => {
  keep(DARK_SONG, false);

  const page = openPage({ url: '/music/#no-such-album' });

  assert.deepEqual(await view(page), { shown: [PROGRAMMING_DARK.id], current: [`#${PROGRAMMING_DARK.id}`] });
});

test('AC6 a share link opened in place shows the album of the shared song over the album of the song in the player', async () => {
  const page = await listenAndReturn();
  assert.deepEqual((await view(page)).shown, [PROGRAMMING_DARK.id], 'the page opens on the album of the song in the player');

  page.swap(musicArticle(ALBUMS), `/music/?play=${SINGLES_SONG.id}`);

  assert.deepEqual(await view(page), { shown: [SINGLES.id], current: [`#${SINGLES.id}`] });
});

test('AC6 an unknown song in the share link falls back to the album of the song in the player', async () => {
  keep(DARK_SONG, false);

  const page = openPage({ url: '/music/?play=no-such-song' });

  assert.deepEqual(await view(page), { shown: [PROGRAMMING_DARK.id], current: [`#${PROGRAMMING_DARK.id}`] });
});

test('AC7 after the player is closed the Music page shows the first album', async () => {
  keep(DARK_SONG, false);
  const page = openPage({ url: '/music/' });
  assert.deepEqual((await view(page)).shown, [PROGRAMMING_DARK.id], 'the page opens on the album of the kept song');

  page.player.querySelector('.player-close').click();
  page.swap(postArticle(), '/posts/a-post/');
  page.swap(musicArticle(ALBUMS), '/music/');

  assert.equal(page.audio.hasAttribute('src'), false, 'the player holds no song');
  assert.deepEqual(await view(page), { shown: [PROGRAMMING_METAL.id], current: [`#${PROGRAMMING_METAL.id}`] });
});

test('AC7 a song that is on no album of the Music page leaves the first album shown', async () => {
  keep(DARK_SONG, false);
  const page = openPage({ url: '/music/' });
  assert.deepEqual((await view(page)).shown, [PROGRAMMING_DARK.id], 'the page opens on the album of the kept song');

  page.swap(postWithSong(), '/posts/a-post/');
  document.querySelector('main .track-play').click();
  assert.equal(await page.settle(), new URL(POST_SONG.href, ORIGIN).pathname, 'the song of the post plays');
  page.swap(musicArticle(ALBUMS), '/music/');

  assert.deepEqual(await view(page), { shown: [PROGRAMMING_METAL.id], current: [`#${PROGRAMMING_METAL.id}`] });
});

test('AC8 Back to the Music page with a saved scroll position does not scroll to the row', async () => {
  let scrolls = [];
  const page = await listenAndReturn({ state: { scroll: SAVED_SCROLL }, beforeReturn: (each) => (scrolls = recordScrolls(each)) });

  assert.deepEqual({ shown: (await view(page)).shown, scrolls }, { shown: [PROGRAMMING_DARK.id], scrolls: [] });
});

test('AC8 a saved scroll position at the top of the page also wins over the scroll to the row', async () => {
  let scrolls = [];
  const page = await listenAndReturn({ state: { scroll: 0 }, beforeReturn: (each) => (scrolls = recordScrolls(each)) });

  assert.deepEqual({ shown: (await view(page)).shown, scrolls }, { shown: [PROGRAMMING_DARK.id], scrolls: [] });
});
