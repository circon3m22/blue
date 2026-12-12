import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const file = (name) => readFile(new URL('../games/irbis-game/' + name, import.meta.url), 'utf8');

test('only BASE artwork has a source at initial Irbis menu load', async () => {
  const html = await file('index.html');
  const cover = html.match(/<div class="launcher-background"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(cover);
  assert.deepEqual([...cover.matchAll(/\ssrc="([^"]+)"/g)].map(([, src]) => src), ['assets/home-base.png']);
  assert.match(cover, /data-mode-art="hard" data-src="assets\/home-hard\.png"/);
  assert.match(cover, /data-mode-art="lite" data-src="assets\/home-lite\.png"/);
});

test('each alternative mode requests its own background once, with retry on a failed load', async () => {
  const requests = [];
  class Node {
    dataset = {};
    events = new Map();
    attrs = new Map();
    children = [];
    setAttribute(key, value) { this.attrs.set(key, value); }
    removeAttribute(key) { this.attrs.delete(key); }
    hasAttribute(key) { return this.attrs.has(key); }
    set src(value) { this.setAttribute('src', value); requests.push(value); }
    addEventListener(name, callback) { this.events.set(name, callback); }
    querySelectorAll() { return this.children; }
    append(child) { this.children.push(child); }
  }
  const nodes = new Map();
  const byId = (id) => {
    if (!nodes.has(id)) nodes.set(id, new Node());
    return nodes.get(id);
  };
  const hard = new Node(), lite = new Node();
  for (const [mode, img] of [['hard', hard], ['lite', lite]]) {
    img.dataset = { modeArt: mode, src: 'assets/home-' + mode + '.png' };
    byId('launcher').append(img);
  }
  const document = { getElementById: byId, createElement: () => new Node(), querySelectorAll: () => [], addEventListener() {} };
  const window = {};
  runInNewContext(await file('shell.js'), { document, window });
  const shell = window.createIrbisShell({ unlocked: () => 1, coinBalance: () => 0, settings: () => ({}) }, {});
  shell.setMode('base');
  assert.deepEqual(requests, []);
  shell.setMode('hard');
  shell.setMode('base');
  shell.setMode('hard');
  assert.deepEqual(requests, ['assets/home-hard.png']);
  shell.setMode('lite');
  assert.deepEqual(requests, ['assets/home-hard.png', 'assets/home-lite.png']);
  lite.events.get('error')();
  shell.setMode('base');
  shell.setMode('lite');
  assert.deepEqual(requests, ['assets/home-hard.png', 'assets/home-lite.png', 'assets/home-lite.png']);
});
