import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import test from 'node:test';

const source = await readFile(new URL('../games/blue-game/game.js', import.meta.url), 'utf8');

function harness() {
  const pending = new Map(), ids = new Map(), times = [];
  let serial = 0;
  const canvas = new Proxy({}, { get: () => () => {} });
  const node = () => ({
    events: new Map(), width: 480, height: 280, firstChild: {}, classList: { remove() {} }, style: {},
    getContext: () => canvas, querySelectorAll: () => [], setAttribute() {}, append() {}, focus() {},
    addEventListener(name, callback) { this.events.set(name, callback); },
  });
  const document = Object.assign(node(), {
    hidden: false, body: node(), createElement: node,
    getElementById(id) { if (!ids.has(id)) ids.set(id, node()); return ids.get(id); },
  });
  const context = createContext({
    document, MAPS: [], window: node(), Image: function () { return node(); }, matchMedia: () => ({ matches: false }),
    requestAnimationFrame(callback) { pending.set(++serial, callback); return serial; },
    cancelAnimationFrame(id) { pending.delete(id); },
    times,
  });
  const evaluate = (js) => runInContext(js, context);
  evaluate(source);
  evaluate('world={def:{name:"Test"}};tick=dt=>times.push(dt);render=()=>{};');
  return {
    evaluate, document, pending, times,
    advance(at) {
      const queued = [...pending];
      pending.clear();
      for (const [, callback] of queued) callback(at);
    },
  };
}

test('menu and pause have no frame loop; resuming starts one fresh clock', () => {
  const x = harness();
  assert.equal(x.pending.size, 0);
  x.evaluate('resumeScene();resumeScene();');
  assert.equal(x.pending.size, 1);
  x.advance(100);
  x.advance(116);
  assert.deepEqual(x.times, [0, .016]);
  x.evaluate('pause()');
  assert.equal(x.pending.size, 0);
  x.evaluate('resumeScene()');
  x.advance(5_000);
  assert.equal(x.times.at(-1), 0);
  x.evaluate('showMenu()');
  assert.equal(x.pending.size, 0);
});

test('a hidden tab pauses play and returning does not restart without the player', () => {
  const x = harness();
  x.evaluate('resumeScene()');
  x.document.hidden = true;
  x.document.events.get('visibilitychange')();
  assert.equal(x.evaluate('mode'), 'pause');
  assert.equal(x.pending.size, 0);
  x.document.hidden = false;
  x.document.events.get('visibilitychange')();
  assert.equal(x.pending.size, 0);
  x.evaluate('action()');
  assert.equal(x.pending.size, 1);
  x.advance(900);
  assert.deepEqual(x.times, [0]);
});
