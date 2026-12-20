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
    seq: 4, HARD_LEVEL_11: 26, hardRun: true, hardElevenTouchRelease: null, targetShape: null, now: 1,
    performance: {now: () => ctx.now}, width: box.width, window: target(win),
    viewport: {...target(view), getBoundingClientRect: () => box}, document: target({}),
    clearPointer: () => { ctx.cursor = null; ctx.armed = false; },
    resetControl: () => { ctx.cursor = null; ctx.armed = false; },
    drawRefraction() {}, queueRefraction() {}, queueFrame() {}, trackMovement() {},
    protect() {}, noteControl() {}, musicBlocked: false, muted: true,
    sweepHover: (from, to) => actions.push(['sweep',from.x,to.x]),
    checkHover: (x) => actions.push(['hover',x]),
    matching: (x) => { actions.push(['click',x]); return ctx.targetShape; }, trigger() {},
    act: (link,item) => { actions.push(['act',item.id,link?.dest]); return Boolean(link); },
  };
  runInNewContext(handlers, ctx);
  const dispatch = (type, pointerType, isPrimary, x, extra={}) => {
    (view[type] ?? win[type])({pointerType,isPrimary,clientX:x,clientY:490,buttons:1,ctrlKey:false,relatedTarget:null,...extra});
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

test('a HARD 11 short touch release cannot activate the legacy full-board restart', () => {
  for(const clickType of ['touch','mouse']){
    const {ctx,dispatch,actions}=bind();ctx.seq=26;ctx.targetShape={id:'4',click:{dest:1}};
    dispatch('pointerdown','touch',true,98);
    dispatch('pointermove','touch',true,101);
    dispatch('pointerup','touch',true,101);
    ctx.now=75;
    dispatch('click',clickType,false,100);
    assert.deepEqual(actions,[['sweep',98,101],['click',100]]);
    assert.equal(ctx.hardElevenTouchRelease,null);
  }
});

test('HARD 11 still accepts real mouse clicks and touches on the crystal and explicit restart', () => {
  const {ctx,dispatch,actions}=bind();ctx.seq=26;
  for(const target of [{id:'16',click:{dest:28}},{id:'33',click:{dest:'next'}}]){
    ctx.targetShape=target;
    dispatch('pointerdown','touch',true,98);
    dispatch('pointerup','touch',true,98);
    dispatch('click','mouse',false,98);
  }
  ctx.targetShape={id:'4',click:{dest:1}};
  dispatch('pointerdown','touch',true,98);
  dispatch('pointerup','touch',true,98);
  dispatch('pointerdown','mouse',true,98);
  dispatch('click','mouse',true,98);
  assert.deepEqual(actions.filter(x=>x[0]==='act'),[['act','16',28],['act','33','next'],['act','4',1]]);
});

test('HARD 11 compatibility matching expires, resets on cancel, and does not affect neighboring boards', () => {
  for(const scenario of ['expired','cancel','another-point','another-scene','other-board','inactive','lite']){
    const {ctx,dispatch,actions}=bind();ctx.seq=26;ctx.targetShape={id:'4',click:{dest:1}};
    if(scenario==='other-board')ctx.seq=24;
    if(scenario==='inactive')ctx.hardRun=false;
    if(scenario==='lite')ctx.mode='lite';
    dispatch('pointerdown','touch',true,98);
    if(scenario==='cancel')dispatch('pointercancel','touch',true,98);
    else dispatch('pointerup','touch',true,98);
    if(scenario==='expired')ctx.now=400;
    if(scenario==='another-scene')ctx.scene={data:{hasHover:true}};
    dispatch('click','mouse',true,scenario==='another-point'?110:98);
    assert.deepEqual(actions.filter(x=>x[0]==='act'),[['act','4',1]],scenario);
  }
});
