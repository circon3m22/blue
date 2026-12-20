import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const html = await readFile(new URL('../launcher/index.html', import.meta.url), 'utf8');
test('the shelf label names its selected title and points to the existing detail panel', () => {
  const button = html.match(/<button[^>]+id="shelfAction"[^>]+>/)?.[0];
  assert.ok(button);
  assert.match(button, /type="button"/);
  assert.match(button, /aria-labelledby="shelfLabel nm"/);
  assert.match(button, /aria-controls="detail"/);
  assert.match(html, /<span id="shelfLabel">Открыть<\/span>/);
  assert.match(html, /<h1 id="nm"><\/h1>/);
  assert.match(html, /id="detail" aria-label="Игра" inert/);
});

test('shelf activation enters the standard current game card, with immediate focus only via keyboard', () => {
  const code = html.match(/^q\('#shelfAction'\)\.onclick=.*;$/m)?.[0];
  assert.ok(code);
  const el = {};
  const opened = [];
  runInNewContext(code, {q: () => el, openDetail: options => opened.push(options.transferFocus)});
  el.onclick({detail: 1});
  el.onclick({detail: 0});
  assert.deepEqual(opened, [false, true]);
});
