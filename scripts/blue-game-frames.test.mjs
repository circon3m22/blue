import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import test from 'node:test';

const source = await readFile(new URL('../games/blue-game/game.js', import.meta.url), 'utf8');
const progress = await readFile(new URL('../games/blue-game/progress.js', import.meta.url), 'utf8');

function harness() {
  const pending = new Map(), ids = new Map(), times = [];
  let serial = 0;
  const portrait = { matches: false };
  const canvas = new Proxy({}, { get: () => () => {} });
  const node = () => ({
    hidden: true, inert: false,
    events: new Map(), width: 480, height: 280, firstChild: {}, classList: { remove() {} }, style: {},
    getBoundingClientRect: () => ({width: 480, height: 280}),
    getContext: () => canvas, querySelectorAll: () => [], setAttribute() {}, append() {},
    focus() { document.activeElement = this; },
    addEventListener(name, callback) { this.events.set(name, callback); },
  });
  const document = Object.assign(node(), {
    hidden: false, body: node(), createElement: node,
    getElementById(id) { if (!ids.has(id)) ids.set(id, node()); return ids.get(id); },
  });
  const context = createContext({
    document, MAPS: [], window: node(), Image: function () { return node(); }, matchMedia: (query) => query.includes('orientation') ? portrait : { matches: false },
    requestAnimationFrame(callback) { pending.set(++serial, callback); return serial; },
    cancelAnimationFrame(id) { pending.delete(id); },
    times,
  });
  const evaluate = (js) => runInContext(js, context);
  evaluate(progress);evaluate(source);
  evaluate('world={def:{name:"Test"},player:{x:50,y:50},width:680,height:420};tick=dt=>times.push(dt);render=()=>{};');
  return {
    evaluate, document, pending, times, portrait,
    key(code, shiftKey = false) {
      let prevented = false;
      document.events.get('keydown')({code, shiftKey, preventDefault() { prevented = true; }});
      return prevented;
    },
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

test('touch portrait blocks gameplay without a clock jump when the same level resumes', () => {
  const x = harness();
  x.portrait.matches = true;
  x.evaluate('resumeScene()');
  assert.equal(x.evaluate('$("rotate-screen").hidden'), false);
  assert.equal(x.evaluate('$("game").inert'), true);
  assert.equal(x.pending.size, 0);
  x.portrait.matches = false;
  x.evaluate('syncOrientation()');
  assert.equal(x.evaluate('$("rotate-screen").hidden'), true);
  assert.equal(x.evaluate('$("game").inert'), false);
  x.advance(1000);
  x.advance(1016);
  x.portrait.matches = true;
  x.evaluate('syncOrientation()');
  assert.equal(x.pending.size, 0);
  x.portrait.matches = false;
  x.evaluate('syncOrientation()');
  x.advance(9000);
  assert.deepEqual(x.times, [0, .016, 0]);
});

test('rotating an already paused game does not dismiss pause; backing out clears the prompt', () => {
  const x = harness();
  x.evaluate('resumeScene();pause()');
  x.portrait.matches = true;
  x.evaluate('syncOrientation()');
  assert.equal(x.evaluate('$("rotate-screen").hidden'), false);
  x.portrait.matches = false;
  x.evaluate('syncOrientation()');
  assert.equal(x.evaluate('mode'), 'pause');
  assert.equal(x.pending.size, 0);
  x.portrait.matches = true;
  x.evaluate('syncOrientation();$("rotate-back").onclick()');
  assert.equal(x.evaluate('mode'), 'menu');
  assert.equal(x.evaluate('$("rotate-screen").hidden'), true);
});

test('pause is modal, loops keyboard focus both ways, and restores game controls', () => {
  const x = harness(), get = id => x.document.getElementById(id);
  const background = ['game-top', 'game-hud', 'arena', 'weapons', 'game-touch'];
  const controls = ['action', 'pause-sound', 'quit', 'launcher-link'].map(get);
  get('overlay').querySelectorAll = () => controls;
  x.evaluate('resumeScene();pause();');
  assert.equal(get('overlay').hidden, false);
  assert.ok(background.every(id => get(id).inert));
  assert.equal(x.document.activeElement, get('action'));
  assert.equal(x.key('Tab', true), true);
  assert.equal(x.document.activeElement, controls.at(-1));
  assert.equal(x.key('Tab'), true);
  assert.equal(x.document.activeElement, get('action'));
  assert.equal(x.key('Tab'), true);
  assert.equal(x.document.activeElement, get('pause-sound'));
  assert.equal(x.key('Escape'), true);
  assert.equal(x.document.activeElement, get('arena'));
  assert.ok(background.every(id => !get(id).inert));
  x.evaluate('pause();showMenu()');
  assert.equal(get('overlay').hidden, true);
  assert.ok(background.every(id => !get(id).inert));
  assert.equal(x.document.activeElement, get('start'));
});

test('the portrait prompt keeps focus while paused, then restores the pause dialog', () => {
  const x = harness(), get = id => x.document.getElementById(id);
  x.evaluate('resumeScene();pause();');
  x.portrait.matches = true;
  x.evaluate('syncOrientation()');
  assert.equal(x.document.activeElement, get('rotate-back'));
  assert.equal(get('game').inert, true);
  assert.equal(x.key('Tab'), true);
  assert.equal(x.key('Tab', true), true);
  assert.equal(x.document.activeElement, get('rotate-back'));
  x.portrait.matches = false;
  x.evaluate('syncOrientation()');
  assert.equal(get('game').inert, false);
  assert.equal(get('arena').inert, true);
  assert.equal(x.document.activeElement, get('action'));
  x.evaluate('resumeScene()');
  assert.equal(get('arena').inert, false);
  assert.equal(x.document.activeElement, get('arena'));
});
