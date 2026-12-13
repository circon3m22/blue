import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../games/ottisk/cinema.js', import.meta.url), 'utf8');

test('Space activates the focused film control instead of intercepting it', () => {
  const film = { paused: false, pause() { this.paused = true; } };
  const button = { setAttribute() {} };
  const dialog = { classList: { remove() {} }, querySelector: id => id === '#film' ? film : button };
  const document = { body: { append() {} }, createElement: () => dialog, addEventListener() {} };
  runInNewContext(source, { window: {}, document, setTimeout(){}, clearTimeout(){} });
  function space(target) {
    const event = { code: 'Space', target, defaultPrevented: false,
      preventDefault(){ this.defaultPrevented = true; } };
    dialog.onkeydown(event);
    return event.defaultPrevented;
  }
  assert.equal(space({closest: selector => selector === 'button' ? button : null}), false);
  assert.equal(film.paused, false);
  assert.equal(space({closest: () => null}), true);
  assert.equal(film.paused, true);
});
