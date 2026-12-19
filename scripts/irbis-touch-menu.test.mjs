import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const file = rel => readFile(new URL(rel, import.meta.url), 'utf8');
const [shellSource, markup, css, pages] = await Promise.all([
  file('../games/irbis-game/shell.js'), file('../games/irbis-game/index.html'),
  file('../games/irbis-game/game.css'), file('./assemble-pages.mjs'),
]);

test('the mobile back control uses the same home action as the game menus', () => {
  function node() {
    return {
      dataset: {},
      handlers: new Map(),
      append() {},
      querySelector() { return this; },
      querySelectorAll() { return []; },
      addEventListener(name, fn) { this.handlers.set(name, fn); },
      setAttribute() {},
      focus() { this.focused = true; },
      click() { this.handlers.get('click')?.(); },
    };
  }
  const ids = new Map(), back = node();
  const by = id => {
    if (!ids.has(id)) ids.set(id, node());
    return ids.get(id);
  };
  const dom = {
    getElementById: by,
    createElement: node,
    querySelectorAll: selector => selector === '.go-home' ? [back] : [],
    addEventListener() {},
  };
  const window = {};
  runInNewContext(shellSource, { window, document: dom });
  const profile = { unlocked: () => 1, coinBalance: () => 0, settings: () => ({}) };
  let homes = 0, shell;
  const actions = new Proxy({ home: () => { homes++; shell.show('home'); } }, {
    get: (target, key) => target[key] ?? (() => {}),
  });
  shell = window.createIrbisShell(profile, actions);
  shell.show('game', { focus: false });
  assert.equal(by('viewport').hidden, false);
  by('leave-board').click();
  assert.equal(homes, 1);
  assert.equal(shell.page(), 'home');
  assert.equal(by('viewport').hidden, true);
  assert.equal(by('play').focused, true);
  back.click();
  assert.equal(homes, 2);
});

test('the native back control stays out of the desktop and menu layouts', () => {
  assert.match(markup, /<div id="viewport" hidden><\/div>\s*<button id="leave-board" type="button" aria-label="Главное меню"/u);
  assert.match(css, /#leave-board\s*\{\s*display:\s*none\s*;\s*\}/);
  assert.match(css, /@media \(hover: none\) and \(pointer: coarse\)\s*\{[\s\S]*?#viewport:not\(\[hidden\]\) \+ #leave-board/);
});

test('title, description, visible badge and BLUE catalogue use the same release', () => {
  const match = /'irbis-game': \{ version: '([^']+)' \}/.exec(pages);
  assert.ok(match);
  const number = match[1].split(' ')[0];
  const version = 'Ирбис Игра ' + match[1];
  assert.ok(markup.includes('<title>' + version + '</title>'));
  assert.ok(markup.includes('content="' + version + '.'));
  assert.ok(markup.includes('aria-label="' + version + '" data-mode='));
  assert.ok(markup.includes('aria-label="Версия ' + number + '">' + number + '</span>'));
});
