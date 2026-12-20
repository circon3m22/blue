import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const game = await readFile(new URL('../games/irbis-game/game.js', import.meta.url), 'utf8');
const move = game.slice(game.indexOf('  function move(event)'), game.indexOf('  window.addEventListener("pointermove"'));
const queue = game.slice(game.indexOf('  function queueRefraction()'), game.indexOf('  function protect(active)'));

test('pointer samples still reach collision, but the lens paints only the latest sample per frame', () => {
  const frames = [], paints = [], hits = [], settings = { refraction: true, proclick: true };
  const ctx = {
    requestAnimationFrame: frame => frames.push(frame),
    scene: { data: { hasHover: true } }, refractionFramePending: false,
    cursor: null, controlDown: false, heldControlKeys: new Set(), armed: false, blockedUntil: 0, mode: 'base',
    protectedCursor: true, rotatedAway:false, touchDevice:false, secondaryTouch:()=>false, routeBoard:()=>true,
    trail:{current:()=>null}, ctrlActive:()=>ctx.protectedCursor, routeProbe:x=>hits.push(x), startRoute:(_,x)=>hits.push(x), profile: { settings: () => settings },
    noteControl() {}, viewport: { getBoundingClientRect: () => ({ width: 100 }) }, width: 100, performance,
    trackMovement() {}, drawRefraction: () => {
      if (ctx.protectedCursor && settings.refraction) paints.push(ctx.cursor.x);
    }, checkHover: x => hits.push(x),
  };
  runInNewContext(queue + move, ctx);
  const moveAt = (x, ctrlKey = true) => ctx.move({ pointerType: 'mouse', ctrlKey, clientX: x, clientY: 1 });
  for (let x = 1; x <= 80; x++) moveAt(x);
  assert.equal(hits.length, 80);
  assert.equal(frames.length, 1);
  assert.deepEqual(paints, []);
  frames.shift()();
  assert.deepEqual(paints, [80]);
  moveAt(81);
  assert.equal(frames.length, 1);
  ctx.protectedCursor = false;
  frames.shift()();
  moveAt(82, false);
  assert.deepEqual(paints, [80]);
  assert.equal(frames.length, 0);
  assert.equal(hits.at(-1), 82);
});
