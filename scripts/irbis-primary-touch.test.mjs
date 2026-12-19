import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

// Exercise the real input listeners independently of the SVG artwork and the
// account bridge. The HARD collision spy records the endpoints actually used.
const source = await readFile(new URL('../games/irbis-game/game.js', import.meta.url), 'utf8');
const handlers = source.slice(source.indexOf('  function move(event)'), source.indexOf('  document.addEventListener("keydown"'));

function bind() {
  const win = {}, view = {}, actions = [], box = {left:0,top:0,width:1280,height:720};
  const target = handlers => ({addEventListener: (type, cb) => { handlers[type] = cb; }});
  const ctx = {
    cursor: null, armed: false, lastHover: null, controlDown: false, protectedCursor: false,
    heldControlKeys: new Set(), scene: {data: {hasHover: true}}, mode: 'hard', blockedUntil: 0,
    performance: {now: () => 1}, width: box.width, window: target(win),
    viewport: {...target(view), getBoundingClientRect: () => box}, document: target({}),
    clearPointer: () => { ctx.cursor = null; ctx.armed = false; },
    resetControl: () => { ctx.cursor = null; ctx.armed = false; },
    drawRefraction() {}, queueRefraction() {}, queueFrame() {}, trackMovement() {},
    protect() {}, noteControl() {}, musicBlocked: false, muted: true,
    sweepHover: (from, to) => actions.push(['sweep',from.x,to.x]),
    checkHover: (x) => actions.push(['hover',x]),
    matching: (x) => { actions.push(['click',x]); return null; }, trigger() {},
  };
  runInNewContext(handlers, ctx);
  const dispatch = (type, pointerType, isPrimary, x) => {
    (view[type] ?? win[type])({pointerType,isPrimary,clientX:x,clientY:490,buttons:1,ctrlKey:false,relatedTarget:null});
  };
  return {ctx,dispatch,actions};
}

test('secondary contacts cannot move or cancel the live HARD maze cursor', () => {
  const {ctx,dispatch,actions} = bind();
  dispatch('pointerdown','touch',true,140);
  dispatch('pointermove','touch',true,153);
  dispatch('pointerdown','touch',false,1190);
  dispatch('pointermove','touch',false,1200);
  for(const type of ['pointerout','pointerup','pointercancel']) dispatch(type,'touch',false,1200);
  dispatch('pointermove','touch',true,161);
  assert.deepEqual(actions, [['sweep',140,153],['sweep',153,161]]);
  assert.equal(ctx.armed,true);
  dispatch('pointermove','touch',true,360);
  assert.deepEqual(actions[2],['sweep',161,360]);
  dispatch('pointerup','touch',true,360);
  assert.equal(ctx.cursor,null);
  assert.equal(ctx.armed,false);
});

test('primary cancel and fresh taps or mouse input still work', () => {
  const {ctx,dispatch,actions} = bind();
  dispatch('pointerdown','touch',true,140);
  dispatch('pointercancel','touch',true,140);
  assert.equal(ctx.cursor,null);
  dispatch('pointerdown','touch',true,200);
  // Chromium's native compatibility click need not keep isPrimary.
  dispatch('click','touch',false,200);
  dispatch('pointermove','mouse',true,240);
  dispatch('click','mouse',true,240);
  assert.deepEqual(actions,[['click',200],['sweep',200,240],['click',240]]);
});
