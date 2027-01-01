import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';

const require = createRequire(import.meta.url);
const SCRIPTS = ['../assets/js/player.js', '../assets/js/music.js'].map((path) => require.resolve(path));
const ORIGIN = 'https://sadensmol.com';
const FIRST = { id: 'first', href: '/music/first.mp3', title: 'First song' };
const SECOND = { id: 'second', href: '/music/second.mp3', title: 'Second song' };
const SAVED = { src: FIRST.href, title: FIRST.title, time: 30, playing: true };
const FAKED_GLOBALS = ['window', 'document', 'sessionStorage', 'navigator', 'history'];

let originals;
let warn;

beforeEach(() => {
  originals = FAKED_GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  warn = mock.method(console, 'warn', () => {});
  mock.timers.enable({ apis: ['setTimeout'] });
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

class FakeElement {
  listeners = [];
  attributes = new Map();
  classes = new Set();
  children = {};
  textContent = '';
  hidden = false;

  constructor(attributes = {}) {
    for (const [name, value] of Object.entries(attributes)) this.attributes.set(name, value);
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  get classList() {
    return { toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)) };
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  querySelector(selector) {
    return this.children[selector] ?? null;
  }

  querySelectorAll() {
    return [];
  }

  closest() {
    return null;
  }

  addEventListener(type, listener, { signal, ...options } = {}) {
    const entry = { type, listener, options };
    this.listeners.push(entry);
    signal?.addEventListener('abort', () => {
      this.listeners = this.listeners.filter((each) => each !== entry);
    });
  }

  dispatch(type, event) {
    for (const each of [...this.listeners]) if (each.type === type) each.listener(event);
  }

  click(how = {}) {
    let prevented = false;
    const event = {
      button: 0,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      ...how,
      preventDefault: () => {
        prevented = true;
      },
    };
    this.dispatch('click', event);
    return prevented;
  }
}

// Like a real audio element: the events come after the call that causes them.
class FakeAudio extends FakeElement {
  paused = true;
  currentTime = 0;
  refusesPlay = false;
  plays = 0;
  loaded = false;

  set src(value) {
    this.attributes.set('src', value);
    this.load();
  }

  fire(type) {
    this[`on${type}`]?.();
    this.dispatch(type);
  }

  fireLater(type) {
    queueMicrotask(() => this.fire(type));
  }

  load() {
    if (this.loaded) this.fireLater('emptied');
    this.loaded = this.hasAttribute('src');
    this.paused = true;
    this.currentTime = 0;
  }

  play() {
    this.plays += 1;
    if (this.refusesPlay) return Promise.reject(new DOMException('refused', 'NotAllowedError'));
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

function rowsOf(songs) {
  return songs.map((song) => {
    const row = new FakeElement({ 'data-track-id': song.id });
    const play = new FakeElement({ href: song.href });
    play.textContent = song.title;
    const share = new FakeElement({ href: `/music/?play=${song.id}` });
    share.textContent = 'Share';
    const toggle = new FakeElement({ 'aria-label': `Play ${song.title}` });
    toggle.hidden = true;
    row.children = { '.track-toggle': toggle, '.track-play': play, '.track-share': share };
    return row;
  });
}

function openPage({ query = '', listed = [FIRST, SECOND], saved = null, refusesPlay = false, state = { kept: true }, navigator = {} } = {}) {
  const audio = new FakeAudio();
  audio.refusesPlay = refusesPlay;
  const title = new FakeElement();
  const player = new FakeElement();
  player.hidden = true;
  player.children = { '.player-title': title, audio, '.player-close': new FakeElement() };
  const rows = rowsOf(listed);
  const window = new FakeElement();
  window.location = new URL(`/music/${query}`, ORIGIN);
  const history = {
    state,
    replaceState(next, _title, url = window.location.href) {
      this.state = next;
      window.location = new URL(url, window.location);
    },
  };
  const document = Object.assign(new FakeElement(), {
    getElementById: (id) => (id === 'player' ? player : null),
    querySelectorAll: (selector) => lists[selector] ?? [],
  });
  const lists = {};
  function list(found) {
    lists['.track'] = found;
    lists['.track-play'] = found.map((row) => row.children['.track-play']);
  }
  list(rows);
  const globals = {
    window,
    document,
    sessionStorage: { getItem: () => saved && JSON.stringify(saved), setItem() {}, removeItem() {} },
    navigator,
    history,
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { configurable: true, value });
  for (const script of SCRIPTS) {
    delete require.cache[script];
    require(script);
  }
  return {
    audio,
    title,
    player,
    document,
    history,
    address: () => window.location.href,
    rows,
    close: player.children['.player-close'],
    shares: rows.map((row) => row.children['.track-share']),
    move(path, nextState = null) {
      window.location = new URL(path, ORIGIN);
      history.state = nextState;
      window.dispatch('popstate');
    },
    show(found, nextQuery = '', nextState = {}) {
      list(found);
      rows.splice(0, rows.length, ...found);
      window.location = new URL(`/music/${nextQuery}`, ORIGIN);
      history.state = nextState;
      window.dispatch('page:load');
      return found.map((row) => row.children['.track-share']);
    },
  };
}

function clipboard({ refusal = null } = {}) {
  const written = [];
  return {
    written,
    navigator: {
      clipboard: {
        writeText: async (text) => {
          if (refusal) throw refusal;
          written.push(text);
        },
      },
    },
  };
}

function warnings() {
  return warn.mock.calls.map(({ arguments: [message] }) => message);
}

function song({ audio, title, player }) {
  return { src: audio.getAttribute('src'), title: title.textContent, time: audio.currentTime, paused: audio.paused, hidden: player.hidden };
}

const NO_SONG = { src: null, title: '', time: 0, paused: true, hidden: true };
const SECOND_STARTED = { src: SECOND.href, title: SECOND.title, time: 0, paused: false, hidden: false };

test('D-j Share hands the title and the absolute link to the browser', async () => {
  const shared = [];
  const copy = clipboard();
  const page = openPage({
    navigator: {
      ...copy.navigator,
      share: async (data) => {
        shared.push(data);
      },
    },
  });

  assert.equal(page.shares[1].click(), true);
  await nextTurn();

  assert.deepEqual(shared, [{ title: SECOND.title, url: `${ORIGIN}/music/?play=second` }]);
  assert.deepEqual([copy.written, page.shares[1].textContent, warnings()], [[], 'Share', []]);
});

test('D-j a cancelled share is ignored', async () => {
  let calls = 0;
  const page = openPage({
    navigator: {
      share: async () => {
        calls++;
        throw new DOMException('cancelled', 'AbortError');
      },
    },
  });

  page.shares[0].click();
  await nextTurn();

  assert.deepEqual([calls, warnings(), page.shares[0].textContent], [1, [], 'Share']);
});

test('D-j a failed share is logged once', async () => {
  const page = openPage({
    navigator: {
      share: async () => {
        throw new DOMException('refused', 'NotAllowedError');
      },
    },
  });

  page.shares[0].click();
  await nextTurn();

  assert.equal(warnings().length, 1);
  assert.match(warnings()[0], /share/);
});

test('D-j Share copies the absolute link and says Copied! for two seconds', async () => {
  const { navigator, written } = clipboard();
  const page = openPage({ navigator });

  assert.equal(page.shares[0].click(), true);
  await nextTurn();

  assert.deepEqual(written, [`${ORIGIN}/music/?play=first`]);
  assert.deepEqual(page.shares.map((link) => link.textContent), ['Copied!', 'Share']);
  mock.timers.tick(1999);
  assert.equal(page.shares[0].textContent, 'Copied!');
  mock.timers.tick(1);
  assert.equal(page.shares[0].textContent, 'Share');
});

test('D-j a second copy shows Copied! for two seconds again', async () => {
  const page = openPage(clipboard());
  page.shares[0].click();
  await nextTurn();
  mock.timers.tick(1500);

  page.shares[0].click();
  await nextTurn();
  mock.timers.tick(1999);

  assert.equal(page.shares[0].textContent, 'Copied!');
  mock.timers.tick(1);
  assert.equal(page.shares[0].textContent, 'Share');
});

for (const [name, navigator] of [
  ['a refused copy', clipboard({ refusal: new DOMException('refused', 'NotAllowedError') }).navigator],
  ['a missing clipboard', {}],
]) {
  test(`D-j ${name} is logged once and does not say Copied!`, async () => {
    const page = openPage({ navigator });

    assert.equal(page.shares[0].click(), true);
    await nextTurn();

    assert.equal(page.shares[0].textContent, 'Share');
    assert.equal(warnings().length, 1);
    assert.match(warnings()[0], /copy/);
  });
}

for (const [name, how] of [
  ['Ctrl', { ctrlKey: true }],
  ['Cmd', { metaKey: true }],
  ['Shift', { shiftKey: true }],
  ['Alt', { altKey: true }],
  ['a non-primary button', { button: 1 }],
]) {
  test(`D-j a click on Share with ${name} keeps the normal link behaviour`, async () => {
    const { navigator, written } = clipboard();
    const page = openPage({ navigator });

    const prevented = page.shares[0].click(how);
    await nextTurn();

    assert.deepEqual([prevented, written, page.shares[0].textContent], [false, [], 'Share']);
  });
}

test('H-a a known id starts its song, keeps the address and marks the entry as played', () => {
  const page = openPage({ query: '?play=second#top' });

  assert.deepEqual(song(page), SECOND_STARTED);
  assert.equal(page.address(), `${ORIGIN}/music/?play=second#top`);
  assert.deepEqual(page.history.state, { kept: true, played: true });
});

test('H-a a fresh entry without a state starts its song', () => {
  const page = openPage({ query: '?play=second', state: null });

  assert.deepEqual(song(page), SECOND_STARTED);
  assert.deepEqual(page.history.state, { played: true });
});

test('D-k a known id starts from the beginning over a saved song', () => {
  assert.deepEqual(song(openPage({ query: '?play=second', saved: SAVED })), SECOND_STARTED);
});

test('D-k a known id restarts the same saved song from the beginning', () => {
  const page = openPage({ query: '?play=first', saved: SAVED });

  assert.deepEqual(song(page), { src: FIRST.href, title: FIRST.title, time: 0, paused: false, hidden: false });
});

for (const [name, query] of [
  ['an unknown id', '?play=third'],
  ['an empty id', '?play='],
  ['no id', ''],
]) {
  test(`D-k ${name} starts no song and keeps the address`, () => {
    const page = openPage({ query });

    assert.deepEqual(song(page), NO_SONG);
    assert.equal(page.address(), `${ORIGIN}/music/${query}`);
    assert.deepEqual(page.history.state, { kept: true });
  });

  test(`D-k ${name} keeps the saved song`, () => {
    const page = openPage({ query, saved: SAVED });

    assert.deepEqual(song(page), { src: FIRST.href, title: FIRST.title, time: 30, paused: false, hidden: false });
  });
}

test('D-k a refused start keeps the shared song visible and paused', async () => {
  const page = openPage({ query: '?play=second', refusesPlay: true });

  await nextTurn();

  assert.deepEqual(song(page), { ...SECOND_STARTED, paused: true });
  assert.equal(page.history.state.played, true);
  assert.equal(warnings().length, 1);
  assert.match(warnings()[0], /start/);
});

test('E-h a share link followed inside the site starts its song and keeps the query', () => {
  const page = openPage({ listed: [], saved: SAVED });

  page.show(rowsOf([FIRST, SECOND]), '?play=second');

  assert.deepEqual(song(page), SECOND_STARTED);
  assert.equal(page.address(), `${ORIGIN}/music/?play=second`);
  assert.deepEqual(page.history.state, { played: true });
});

test('E-h a Music page opened inside the site without an id keeps the song', () => {
  const page = openPage({ listed: [], saved: SAVED });

  page.show(rowsOf([FIRST, SECOND]));

  assert.deepEqual(song(page), { src: FIRST.href, title: FIRST.title, time: 30, paused: false, hidden: false });
  assert.deepEqual(page.history.state, {});
});

test('E-f Share copies once on a Music page opened inside the site', async () => {
  const { navigator, written } = clipboard();
  const page = openPage({ navigator });
  const shares = page.show(rowsOf([FIRST, SECOND]));

  assert.equal(shares[1].click(), true);
  await nextTurn();

  assert.deepEqual([written, shares[1].textContent], [[`${ORIGIN}/music/?play=second`], 'Copied!']);
});

async function openSettled(options) {
  const page = openPage(options);
  await nextTurn();
  return page;
}

function toggleOf(page, index) {
  return page.rows[index].children['.track-toggle'];
}

function drawn({ rows }) {
  return rows.map((row) => [row.children['.track-toggle'].getAttribute('aria-label'), row.classes.has('playing')]);
}

const PLAY_FIRST = [`Play ${FIRST.title}`, false];
const PLAY_SECOND = [`Play ${SECOND.title}`, false];
const PAUSE_FIRST = [`Pause ${FIRST.title}`, true];
const PAUSE_SECOND = [`Pause ${SECOND.title}`, true];
const NONE_PLAYS = [PLAY_FIRST, PLAY_SECOND];
const FIRST_PLAYS = [PAUSE_FIRST, PLAY_SECOND];
const SECOND_PLAYS = [PLAY_FIRST, PAUSE_SECOND];
const FIRST_AT_30 = { src: FIRST.href, title: FIRST.title, time: 30, paused: false, hidden: false };

test('G-b the script shows the toggle of each row', async () => {
  const page = await openSettled();

  assert.deepEqual(page.rows.map((_, index) => toggleOf(page, index).hidden), [false, false]);
  assert.deepEqual(drawn(page), NONE_PLAYS);
});

test('G-b the script shows the toggles of a Music page opened inside the site', async () => {
  const page = await openSettled({ listed: [] });

  page.show(rowsOf([FIRST, SECOND]));

  assert.deepEqual(page.rows.map((_, index) => toggleOf(page, index).hidden), [false, false]);
});

test('G-c only the row of the playing song says Pause', async () => {
  const page = await openSettled();

  page.rows[1].children['.track-play'].click();
  await nextTurn();

  assert.deepEqual(drawn(page), SECOND_PLAYS);
});

test('G-d a toggle of another song starts it from the beginning', async () => {
  const page = await openSettled({ saved: SAVED });

  toggleOf(page, 1).click();
  await nextTurn();

  assert.deepEqual(song(page), SECOND_STARTED);
  assert.deepEqual(drawn(page), SECOND_PLAYS);
});

test('G-d a toggle of the playing song pauses it at its position', async () => {
  const page = await openSettled({ saved: SAVED });

  toggleOf(page, 0).click();
  await nextTurn();

  assert.deepEqual(song(page), { ...FIRST_AT_30, paused: true });
  assert.deepEqual(drawn(page), NONE_PLAYS);
});

test('G-d a toggle of the paused song continues at its position', async () => {
  const page = await openSettled({ saved: { ...SAVED, playing: false } });

  toggleOf(page, 0).click();
  await nextTurn();

  assert.deepEqual(song(page), FIRST_AT_30);
  assert.deepEqual(drawn(page), FIRST_PLAYS);
});

test('G-d a refused continue is logged once and the row says Play', async () => {
  const page = await openSettled({ saved: { ...SAVED, playing: false }, refusesPlay: true });

  toggleOf(page, 0).click();
  await nextTurn();

  assert.deepEqual(drawn(page), NONE_PLAYS);
  assert.deepEqual(song(page), { ...FIRST_AT_30, paused: true });
  assert.equal(warnings().length, 1);
  assert.match(warnings()[0], /start/);
});

test('G-d a toggle after the close starts its song again', async () => {
  const page = await openSettled({ saved: SAVED });
  page.close.click();
  await nextTurn();

  toggleOf(page, 0).click();
  await nextTurn();

  assert.deepEqual(song(page), { ...FIRST_AT_30, time: 0 });
  assert.deepEqual(drawn(page), FIRST_PLAYS);
});

test('G-e the rows follow a pause and a start in the header player', async () => {
  const page = await openSettled({ saved: SAVED });

  page.audio.pause();
  await nextTurn();
  const paused = drawn(page);
  page.audio.play();
  await nextTurn();

  assert.deepEqual([paused, drawn(page)], [NONE_PLAYS, FIRST_PLAYS]);
});

test('G-e the rows follow the close button', async () => {
  const page = await openSettled({ saved: SAVED });

  page.close.click();
  await nextTurn();

  assert.deepEqual(song(page), { ...NO_SONG, title: FIRST.title });
  assert.deepEqual(drawn(page), NONE_PLAYS);
});

test('G-e a replaced song that does not start leaves every row at Play', async () => {
  const page = await openSettled({ saved: SAVED });
  page.audio.refusesPlay = true;

  page.rows[1].children['.track-play'].click();
  await nextTurn();

  assert.deepEqual(drawn(page), NONE_PLAYS);
});

test('G-e the next song after the end is drawn', async () => {
  const page = await openSettled({ saved: SAVED });

  page.audio.finish();
  await nextTurn();

  assert.deepEqual(drawn(page), SECOND_PLAYS);
});

test('G-e a song that ends and has no next song shows Play', async () => {
  const page = await openSettled({ saved: SAVED });
  page.audio.onended = null;

  page.audio.finish();
  await nextTurn();

  assert.deepEqual(drawn(page), NONE_PLAYS);
});

for (const [name, options, expected] of [
  ['a restored playing song', { saved: SAVED }, FIRST_PLAYS],
  ['a restored paused song', { saved: { ...SAVED, playing: false } }, NONE_PLAYS],
  ['a shared song', { query: '?play=second' }, SECOND_PLAYS],
  ['a song that is not in the list', { saved: { ...SAVED, src: '/music/gone.mp3' } }, NONE_PLAYS],
]) {
  test(`G-e the first draw shows ${name}`, async () => {
    const page = await openSettled(options);

    assert.deepEqual(drawn(page), expected);
  });
}

test('G-e a Music page opened inside the site shows the playing song and stays in sync', async () => {
  const page = await openSettled({ listed: [], saved: SAVED });

  page.show(rowsOf([FIRST, SECOND]));
  const opened = drawn(page);
  page.audio.pause();
  await nextTurn();

  assert.deepEqual([opened, drawn(page)], [FIRST_PLAYS, NONE_PLAYS]);
});

test('G-e page loads add no listener to the audio element and each new toggle acts once', async () => {
  const page = await openSettled({ saved: SAVED });
  const before = page.audio.listeners.length;

  page.show(rowsOf([FIRST, SECOND]));
  page.show(rowsOf([FIRST, SECOND]));
  await nextTurn();
  toggleOf(page, 0).click();
  await nextTurn();

  assert.notEqual(before, 0);
  assert.equal(page.audio.listeners.length, before);
  assert.equal(song(page).paused, true);
});

const PLAYED = { kept: true, played: true };
const SECOND_WAITS = { ...SECOND_STARTED, paused: true };

test('H-a a reload of a played entry keeps the saved song', () => {
  const page = openPage({ query: '?play=second', saved: SAVED, state: PLAYED });

  assert.deepEqual(song(page), FIRST_AT_30);
  assert.deepEqual(page.history.state, PLAYED);
});

test('H-a Back to a played entry keeps the running song', () => {
  const page = openPage({ listed: [], saved: SAVED });

  page.show(rowsOf([FIRST, SECOND]), '?play=second', PLAYED);

  assert.deepEqual(song(page), FIRST_AT_30);
});

test('H-a a share link followed again starts its song again', () => {
  const page = openPage({ query: '?play=second' });
  page.audio.currentTime = 30;

  page.show(rowsOf([FIRST, SECOND]), '?play=second');

  assert.deepEqual(song(page), SECOND_STARTED);
});

test('H-b a hash entry of the started page counts as played', () => {
  const page = openPage({ query: '?play=second' });

  page.move('/music/?play=second#top');

  assert.deepEqual(page.history.state, { played: true });
  assert.equal(page.address(), `${ORIGIN}/music/?play=second#top`);
});

test('H-b a hash entry of a played entry counts as played', () => {
  const page = openPage({ query: '?play=second', state: PLAYED, saved: SAVED });

  page.move('/music/?play=second#top');

  assert.deepEqual(page.history.state, { played: true });
});

for (const [name, leave] of [
  ['another share link', (page) => page.move('/music/?play=first')],
  [
    'the page after it',
    (page) => {
      page.show([]);
      page.move('/music/?play=second');
    },
  ],
]) {
  test(`H-b an entry of ${name} does not count as played`, () => {
    const page = openPage({ query: '?play=second' });
    assert.equal(page.history.state.played, true);

    leave(page);

    assert.equal(page.history.state, null);
  });
}

// A browser accepts a start that a user action causes.
async function openRefused(options) {
  const page = await openSettled({ query: '?play=second', refusesPlay: true, ...options });
  page.audio.refusesPlay = false;
  return page;
}

async function act(page, type, { key, inside = null, target } = {}) {
  const closest = (selector) => (selector.split(', ').includes(inside) ? {} : null);
  page.document.dispatch(type, { type, key, target: target ?? { closest } });
  await nextTurn();
}

for (const [name, type, how] of [
  ['click', 'click', {}],
  ['key press', 'keydown', { key: 'a' }],
  ['Space press', 'keydown', { key: ' ' }],
  ['touch', 'touchend', {}],
  ['key press on the document itself', 'keydown', { key: 'a', target: {} }],
]) {
  test(`H-c the first ${name} starts the refused song`, async () => {
    const page = await openRefused();
    assert.deepEqual(song(page), SECOND_WAITS);

    await act(page, type, how);

    assert.deepEqual(song(page), SECOND_STARTED);
    assert.deepEqual(drawn(page), SECOND_PLAYS);
  });
}

for (const inside of ['#player', '.track-toggle', '.track-play', '.track-share', '.track-download', 'a[href]']) {
  for (const type of ['click', 'keydown', 'touchend']) {
    test(`H-c a ${type} inside ${inside} does not start the song but the next click does`, async () => {
      const page = await openRefused();

      await act(page, type, { key: 'Enter', inside });
      const left = song(page);
      await act(page, 'click');

      assert.deepEqual([left, song(page)], [SECOND_WAITS, SECOND_STARTED]);
    });
  }
}

for (const key of ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta']) {
  test(`H-c ${key} alone does not start the song but the next click does`, async () => {
    const page = await openRefused();

    await act(page, 'keydown', { key });
    const left = song(page);
    await act(page, 'click');

    assert.deepEqual([left, song(page)], [SECOND_WAITS, SECOND_STARTED]);
  });
}

test('H-c the user action works only once', async () => {
  const page = await openRefused();
  await act(page, 'click');
  page.audio.pause();
  await nextTurn();
  assert.deepEqual(song(page), SECOND_WAITS);

  await act(page, 'click');

  assert.deepEqual(song(page), SECOND_WAITS);
  assert.deepEqual(page.document.listeners, []);
});

test('I-a the touch listener captures and is passive', async () => {
  const page = await openRefused();

  const touch = page.document.listeners.filter(({ type }) => type === 'touchend');

  assert.deepEqual(touch.map(({ options }) => options), [{ capture: true, passive: true }]);
});

for (const type of ['touchend', 'click', 'keydown']) {
  test(`I-b a refused ${type} is logged and keeps the wait for the next action`, async () => {
    const page = await openSettled({ query: '?play=second', refusesPlay: true });
    const before = warnings().length;

    await act(page, type, { key: 'a' });
    await act(page, type, { key: 'a' });
    const refused = [song(page), warnings().length - before];
    page.audio.refusesPlay = false;
    await act(page, type, { key: 'a' });

    assert.deepEqual(refused, [SECOND_WAITS, 2]);
    assert.deepEqual(song(page), SECOND_STARTED);
    assert.deepEqual(page.document.listeners, []);
  });
}

for (const [name, between] of [
  ['before the play event', null],
  ['after the play event', nextTurn],
]) {
  test(`I-b a tap whose click comes ${name} starts the song once`, async () => {
    const page = await openRefused();
    const before = page.audio.plays;
    const tap = (type) => page.document.dispatch(type, { type, target: {} });

    tap('touchend');
    if (between) await between();
    tap('click');
    await nextTurn();

    assert.equal(page.audio.plays - before, 1);
    assert.deepEqual(song(page), SECOND_STARTED);
    assert.deepEqual(page.document.listeners, []);
  });
}

for (const [name, end, expected] of [
  ['the toggle starts the song', (page) => toggleOf(page, 1).click(), SECOND_WAITS],
  ['the player starts the song', (page) => page.audio.play(), SECOND_WAITS],
  ['another song is started', (page) => page.rows[0].children['.track-play'].click(), { ...FIRST_AT_30, time: 0, paused: true }],
  ['the player is closed', (page) => page.close.click(), { ...NO_SONG, title: SECOND.title }],
]) {
  test(`H-c no action starts the song after ${name}`, async () => {
    const page = await openRefused();
    assert.equal(page.document.listeners.length, 3);

    end(page);
    await nextTurn();
    page.audio.pause();
    await nextTurn();
    await act(page, 'click');

    assert.deepEqual(song(page), expected);
    assert.deepEqual(page.document.listeners, []);
  });
}

for (const [name, end, expected] of [
  ['the close', (page) => page.close.click(), { ...NO_SONG, title: SECOND.title }],
  ['another song', (page) => page.rows[0].children['.track-play'].click(), { ...FIRST_AT_30, time: 0, paused: true }],
]) {
  test(`I-b a touch after a refused touch and ${name} does not start the song`, async () => {
    const page = await openSettled({ query: '?play=second', refusesPlay: true });
    await act(page, 'touchend');

    end(page);
    await nextTurn();
    page.audio.refusesPlay = false;
    await act(page, 'touchend');

    assert.deepEqual(song(page), expected);
    assert.deepEqual(page.document.listeners, []);
  });
}

test('H-c a click directly after the close does not start the song', async () => {
  const page = await openRefused();

  page.close.click();
  await act(page, 'click');

  assert.deepEqual(song(page), { ...NO_SONG, title: SECOND.title });
  assert.deepEqual(page.document.listeners, []);
});

test('H-c a late event of the replaced song does not end the wait', async () => {
  const page = await openRefused({ saved: { ...SAVED, playing: false } });

  page.audio.fire('emptied');
  await act(page, 'click');

  assert.deepEqual(song(page), SECOND_STARTED);
});

test('H-c the wait goes on after a page swap', async () => {
  const page = await openRefused();

  page.show([]);
  await act(page, 'click');

  assert.deepEqual(song(page), SECOND_STARTED);
});

test('H-c only the newest refused link waits for an action', async () => {
  const page = await openSettled({ query: '?play=second', refusesPlay: true });

  page.show(rowsOf([FIRST, SECOND]), '?play=first');
  await nextTurn();
  page.audio.refusesPlay = false;
  assert.equal(page.document.listeners.length, 3);
  await act(page, 'click');

  assert.deepEqual(song(page), { ...FIRST_AT_30, time: 0 });
  assert.deepEqual(page.document.listeners, []);
});

test('H-c a started song waits for no action', async () => {
  const page = await openSettled({ query: '?play=second' });

  assert.deepEqual(song(page), SECOND_STARTED);
  assert.deepEqual(page.document.listeners, []);
});

test('H-d the Music page without an id waits for no action', async () => {
  const page = await openSettled();

  await act(page, 'click');

  assert.deepEqual(song(page), NO_SONG);
  assert.deepEqual(page.document.listeners, []);
});

test('a policy refusal shows Play until a page gesture starts the linked track', async (t) => {
  const prompt = Object.assign(new FakeElement(), { hidden: true });
  const button = Object.assign(new FakeElement(), { textContent: 'Play' });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });
  const page = await openSettled({ query: '?play=second', refusesPlay: true });

  assert.deepEqual([song(page), prompt.hidden], [SECOND_WAITS, false]);

  page.audio.refusesPlay = false;
  await act(page, 'click', { inside: 'a[href]' });
  assert.deepEqual([song(page), prompt.hidden, page.audio.plays], [SECOND_WAITS, false, 1]);

  await act(page, 'click');
  assert.deepEqual([song(page), prompt.hidden, page.audio.plays], [SECOND_STARTED, true, 2]);
});

test('the Play button retries the linked track within its click', async (t) => {
  const prompt = Object.assign(new FakeElement(), { hidden: true });
  const button = Object.assign(new FakeElement(), { textContent: 'Play' });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });
  const page = await openSettled({ query: '?play=second', refusesPlay: true });
  const load = t.mock.method(page.audio, 'load');
  page.audio.refusesPlay = false;
  const attempts = page.audio.plays;

  page.document.dispatch('click', {
    type: 'click',
    target: { closest: (selector) => selector.split(', ').includes('#player') ? page.player : null },
  });
  assert.equal(page.audio.plays, attempts, 'the page gesture handler ignores player controls');
  button.click({ target: button, currentTarget: button });

  assert.equal(page.audio.plays, attempts + 1, 'one play call within the native click');
  await nextTurn();
  assert.deepEqual([song(page), prompt.hidden, load.mock.callCount()], [SECOND_STARTED, true, 0]);
});

test('the Play button stays available only after a repeated policy refusal', async (t) => {
  const prompt = Object.assign(new FakeElement(), { hidden: true });
  const button = Object.assign(new FakeElement(), { textContent: 'Play' });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });
  const page = await openSettled({ query: '?play=second', refusesPlay: true });

  button.click({ target: button, currentTarget: button });
  await nextTurn();
  assert.deepEqual([song(page), prompt.hidden, page.audio.plays], [SECOND_WAITS, false, 2]);

  const play = t.mock.method(page.audio, 'play', () => Promise.reject(new DOMException('unsupported', 'NotSupportedError')));
  button.click({ target: button, currentTarget: button });
  await nextTurn();
  await act(page, 'click');
  assert.deepEqual([song(page), prompt.hidden, play.mock.callCount()], [SECOND_WAITS, true, 1]);
});

test('closing the player or replacing its track removes the Play prompt', async (t) => {
  let prompt;
  let button;
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });

  for (const [changeSelection, expected] of [
    [(page) => page.close.click(), { ...NO_SONG, title: SECOND.title }],
    [(page) => page.rows[0].children['.track-play'].click(), { ...FIRST_AT_30, time: 0, paused: true }],
  ]) {
    prompt = Object.assign(new FakeElement(), { hidden: true });
    button = Object.assign(new FakeElement(), { textContent: 'Play' });
    const page = await openSettled({ query: '?play=second', refusesPlay: true });
    assert.equal(prompt.hidden, false);

    changeSelection(page);
    await nextTurn();

    assert.deepEqual([song(page), prompt.hidden], [expected, true]);
  }
});

test('a late policy refusal cannot revive Play after the same track is selected again', async (t) => {
  const prompt = Object.assign(new FakeElement(), { hidden: true });
  const button = Object.assign(new FakeElement(), { textContent: 'Play' });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });
  const page = await openSettled({ query: '?play=second', refusesPlay: true });
  assert.equal(prompt.hidden, false);
  const late = Promise.withResolvers();
  const play = t.mock.method(page.audio, 'play', () => Promise.reject(new DOMException('unsupported', 'NotSupportedError')));
  play.mock.mockImplementationOnce(() => late.promise);

  button.click({ target: button, currentTarget: button });
  page.rows[1].children['.track-play'].click();
  await nextTurn();
  assert.deepEqual([song(page), prompt.hidden, play.mock.callCount()], [SECOND_WAITS, true, 2]);

  late.reject(new DOMException('refused', 'NotAllowedError'));
  await nextTurn();
  await act(page, 'click');
  assert.deepEqual([song(page), prompt.hidden, play.mock.callCount()], [SECOND_WAITS, true, 2]);
});

test('a non-policy start failure leaves no gesture retry', async (t) => {
  const prompt = Object.assign(new FakeElement(), { hidden: true });
  const button = Object.assign(new FakeElement(), { textContent: 'Play' });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });
  const play = t.mock.method(FakeAudio.prototype, 'play', () => Promise.reject(new DOMException('unsupported', 'NotSupportedError')));
  const page = await openSettled({ query: '?play=second' });

  await act(page, 'click');

  assert.deepEqual([song(page), prompt.hidden, play.mock.callCount()], [SECOND_WAITS, true, 1]);
});

test('returning to a cached blocked link keeps Play and the page gesture retry', async (t) => {
  const prompt = Object.assign(new FakeElement(), { hidden: true });
  const button = Object.assign(new FakeElement(), { textContent: 'Play' });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });
  const page = await openSettled({ query: '?play=second', refusesPlay: true });
  assert.deepEqual([song(page), prompt.hidden], [SECOND_WAITS, false]);
  const load = t.mock.method(page.audio, 'load');
  let saved;
  t.mock.method(sessionStorage, 'setItem', (_key, value) => { saved = value; });
  t.mock.method(sessionStorage, 'getItem', () => saved ?? null);

  window.dispatch('pagehide', { persisted: true });
  window.dispatch('pageshow', { persisted: true });
  await nextTurn();

  assert.deepEqual([song(page), prompt.hidden, page.audio.plays, load.mock.callCount()], [SECOND_WAITS, false, 1, 0]);

  page.audio.refusesPlay = false;
  await act(page, 'click');
  assert.deepEqual([song(page), prompt.hidden, page.audio.plays, load.mock.callCount()], [SECOND_STARTED, true, 2, 0]);
});

test('allowed playback and unusable share IDs never reveal Play', async (t) => {
  let hidden;
  let revealed;
  const prompt = new FakeElement();
  const button = new FakeElement();
  Object.defineProperty(prompt, 'hidden', {
    get: () => hidden,
    set(value) {
      hidden = value;
      if (!value) revealed = true;
    },
  });
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return prompt;
      if (selector === '.player-autoplay') return button;
    }
    return querySelector.call(this, selector);
  });

  for (const [query, saved, expected] of [
    ['?play=second', null, SECOND_STARTED],
    ['?play=first', { ...SAVED, playing: false }, { ...FIRST_AT_30, time: 0 }],
    ...['', '?play=', '?play=missing-fixture-id'].flatMap((query) => [
      [query, SAVED, FIRST_AT_30],
      [query, null, NO_SONG],
    ]),
  ]) {
    hidden = true;
    revealed = false;
    const page = await openSettled({ query, saved, state: null });

    assert.deepEqual([song(page), prompt.hidden, revealed], [expected, true, false], query || 'no play parameter');
  }
});

function readPlayerPartial() {
  const html = require('node:fs').readFileSync(new URL('../layouts/partials/player.html', import.meta.url), 'utf8');
  const tags = [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi)].map(
    ([tag, slash, name, attrs]) => ({
      tag,
      name: name.toLowerCase(),
      closing: slash === '/',
      attrs,
      classes: (attrs.match(/\sclass=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i)?.[1] ?? '').split(/\s+/).filter(Boolean),
      hidden: /\shidden(?:\s|=|$)/i.test(attrs),
    }),
  );
  return { html, tags };
}

async function openPromptPage(t, options = {}) {
  const partial = readPlayerPartial();
  const promptTag = partial.tags.find(({ closing, classes }) => !closing && classes.includes('player-autoplay-prompt'));
  const titleTag = partial.tags.find(({ closing, classes }) => !closing && classes.includes('player-autoplay-title'));
  const buttonTag = partial.tags.find(({ closing, classes }) => !closing && classes.includes('player-autoplay'));
  assert.ok(promptTag, 'player partial must include .player-autoplay-prompt');
  assert.ok(titleTag, 'player partial must include .player-autoplay-title');
  assert.ok(buttonTag, 'player partial must include .player-autoplay');

  const promptBanner = new FakeElement();
  const promptTitle = new FakeElement();
  promptTitle.hidden = titleTag.hidden;
  const promptButton = new FakeElement();
  promptButton.hidden = buttonTag.hidden;
  promptBanner.children = {
    '.player-autoplay-title': promptTitle,
    '.player-autoplay': promptButton,
  };

  let revealed = false;
  let hidden = promptTag.hidden;
  Object.defineProperty(promptBanner, 'hidden', {
    get: () => hidden,
    set(value) {
      hidden = Boolean(value);
      if (!hidden) revealed = true;
    },
  });

  FakeElement.prototype.querySelector.mock?.restore();
  const querySelector = FakeElement.prototype.querySelector;
  t.mock.method(FakeElement.prototype, 'querySelector', function (selector) {
    if (this.children.audio) {
      if (selector === '.player-autoplay-prompt') return promptBanner;
      if (selector === '.player-autoplay-title') return promptTitle;
      if (selector === '.player-autoplay') return promptButton;
    }
    return querySelector.call(this, selector);
  });

  const page = await openSettled(options);
  return {
    ...page,
    partial,
    promptBanner,
    promptTitle,
    promptButton,
    wasRevealed: () => revealed,
  };
}

test('blocked direct link shows the prompt banner with the song title and Play label', async (t) => {
  const page = await openPromptPage(t, { query: '?play=second', refusesPlay: true });

  const promptMatch = page.partial.html.match(/<div\b[^>]*class="[^"]*\bplayer-autoplay-prompt\b[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
  const buttonMatch = page.partial.html.match(/<button\b[^>]*class="[^"]*\bplayer-autoplay\b[^"]*"[^>]*>([\s\S]*?)<\/button>/i);
  assert.ok(promptMatch, 'player partial must render .player-autoplay-prompt inside #player');
  assert.ok(buttonMatch, 'player partial must render .player-autoplay button');
  const promptText = promptMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const buttonLabel = buttonMatch[1].replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();

  assert.match(promptText, /autoplay/i);
  assert.equal(buttonLabel, 'Play');
  assert.deepEqual(song(page), SECOND_WAITS);
  assert.equal(page.promptBanner.hidden, false);
  assert.equal(page.promptTitle.textContent, SECOND.title);
  assert.equal(page.promptButton.getAttribute('aria-label'), `Play ${SECOND.title}`);
});

test('opening another blocked direct link updates the prompt banner title and Play label', async (t) => {
  const page = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
  assert.equal(page.promptTitle.textContent, SECOND.title);

  page.show(rowsOf([FIRST, SECOND]), '?play=first');
  await nextTurn();

  assert.equal(page.promptBanner.hidden, false);
  assert.equal(page.promptTitle.textContent, FIRST.title);
  assert.equal(page.promptButton.getAttribute('aria-label'), `Play ${FIRST.title}`);
});

test('clicking the prompt Play button or acting on the page starts playback and hides the banner', async (t) => {
  const clickPage = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
  const load = t.mock.method(clickPage.audio, 'load');
  clickPage.audio.refusesPlay = false;
  const attempts = clickPage.audio.plays;

  clickPage.promptButton.click({ target: clickPage.promptButton, currentTarget: clickPage.promptButton });

  assert.equal(clickPage.audio.plays, attempts + 1);
  await nextTurn();
  assert.deepEqual(
    [song(clickPage), clickPage.promptBanner.hidden, clickPage.promptTitle.textContent, load.mock.callCount()],
    [SECOND_STARTED, true, '', 0],
  );

  for (const [type, how] of [
    ['click', {}],
    ['touchend', {}],
    ['keydown', { key: 'a' }],
  ]) {
    const gesturePage = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
    gesturePage.audio.refusesPlay = false;

    await act(gesturePage, type, how);

    assert.deepEqual(
      [song(gesturePage), gesturePage.promptBanner.hidden, gesturePage.promptTitle.textContent],
      [SECOND_STARTED, true, ''],
      type,
    );
  }
});

test('interactive controls, ignored keys, and repeated policy refusals keep the prompt banner visible', async (t) => {
  const page = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
  page.audio.refusesPlay = false;

  await act(page, 'click', { inside: '#player' });
  await act(page, 'click', { inside: 'a[href]' });
  await act(page, 'keydown', { key: 'Escape' });
  await act(page, 'keydown', { key: 'Tab' });

  assert.deepEqual(
    [song(page), page.promptBanner.hidden, page.promptTitle.textContent, page.audio.plays],
    [SECOND_WAITS, false, SECOND.title, 1],
  );

  page.audio.refusesPlay = true;
  page.promptButton.click({ target: page.promptButton, currentTarget: page.promptButton });
  await nextTurn();

  assert.deepEqual(
    [song(page), page.promptBanner.hidden, page.promptTitle.textContent, page.audio.plays],
    [SECOND_WAITS, false, SECOND.title, 2],
  );
});

test('native play, track switch, close, and non-policy errors hide the prompt banner and clear gesture listeners', async (t) => {
  const nativePage = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
  nativePage.audio.paused = false;
  nativePage.audio.fire('play');
  await nextTurn();
  assert.deepEqual(
    [nativePage.promptBanner.hidden, nativePage.promptTitle.textContent, nativePage.document.listeners],
    [true, '', []],
  );

  for (const [name, dismiss] of [
    ['track switch', (page) => page.rows[0].children['.track-play'].click()],
    ['close player', (page) => page.close.click()],
  ]) {
    const page = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
    dismiss(page);
    await nextTurn();
    assert.deepEqual(
      [page.promptBanner.hidden, page.promptTitle.textContent, page.document.listeners],
      [true, '', []],
      name,
    );
  }

  for (const [name, error] of [
    ['NotSupportedError', new DOMException('unsupported', 'NotSupportedError')],
    ['plain error', new Error('network failed')],
  ]) {
    const page = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
    const play = t.mock.method(page.audio, 'play', () => Promise.reject(error));
    page.promptButton.click({ target: page.promptButton, currentTarget: page.promptButton });
    await nextTurn();
    await act(page, 'click');
    assert.deepEqual(
      [page.promptBanner.hidden, page.promptTitle.textContent, page.document.listeners, play.mock.callCount()],
      [true, '', [], 1],
      name,
    );
  }
});

test('bfcache return keeps the blocked prompt banner active and late refusals cannot revive it', async (t) => {
  const page = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
  const load = t.mock.method(page.audio, 'load');
  let saved;
  t.mock.method(sessionStorage, 'setItem', (_key, value) => {
    saved = value;
  });
  t.mock.method(sessionStorage, 'getItem', () => saved ?? null);

  window.dispatch('pagehide', { persisted: true });
  window.dispatch('pageshow', { persisted: true });
  await nextTurn();

  assert.deepEqual(
    [song(page), page.promptBanner.hidden, page.promptTitle.textContent, page.audio.plays, load.mock.callCount()],
    [SECOND_WAITS, false, SECOND.title, 1, 0],
  );

  page.audio.refusesPlay = false;
  await act(page, 'click');
  assert.deepEqual(
    [song(page), page.promptBanner.hidden, page.promptTitle.textContent, page.audio.plays],
    [SECOND_STARTED, true, '', 2],
  );

  const latePage = await openPromptPage(t, { query: '?play=second', refusesPlay: true });
  const late = Promise.withResolvers();
  const play = t.mock.method(latePage.audio, 'play', () => Promise.reject(new DOMException('unsupported', 'NotSupportedError')));
  play.mock.mockImplementationOnce(() => late.promise);

  latePage.promptButton.click({ target: latePage.promptButton, currentTarget: latePage.promptButton });
  latePage.rows[1].children['.track-play'].click();
  await nextTurn();
  late.reject(new DOMException('refused', 'NotAllowedError'));
  await nextTurn();
  await act(latePage, 'click');

  assert.deepEqual(
    [song(latePage), latePage.promptBanner.hidden, latePage.promptTitle.textContent, play.mock.callCount()],
    [SECOND_WAITS, true, '', 2],
  );
});

test('allowed autoplay and missing, empty, or unknown play parameters never reveal the prompt banner', async (t) => {
  for (const [query, saved, expected] of [
    ['?play=second', null, SECOND_STARTED],
    ['?play=first', { ...SAVED, playing: false }, { ...FIRST_AT_30, time: 0 }],
    ...['', '?play=', '?play=missing-fixture-id'].flatMap((query) => [
      [query, SAVED, FIRST_AT_30],
      [query, null, NO_SONG],
    ]),
  ]) {
    const page = await openPromptPage(t, { query, saved, state: null });

    assert.deepEqual(
      [song(page), page.promptBanner.hidden, page.wasRevealed(), page.promptTitle.textContent],
      [expected, true, false, ''],
      query || 'no play parameter',
    );
  }
});
