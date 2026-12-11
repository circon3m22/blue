import test from 'node:test';
import assert from 'node:assert/strict';
import {startVisibleFrameLoop} from '../app/visible-frame-loop.ts';
import {observeJoystickRelease} from '../app/joystick-release.ts';
import {FramePaintLimiter} from '../app/render-preferences.ts';
import {RunnerFrameBudget} from '../app/runner-frame-budget.ts';

test('hidden page stops frame requests and resume resets the clock once',()=>{
 const doc=Object.assign(new EventTarget(),{hidden:false});
 let id=0,resets=0,ticks=0;
 const queue=new Map();
 const raf={requestAnimationFrame:fn=>{queue.set(++id,fn);return id;},cancelAnimationFrame:key=>queue.delete(key)};
 const step=now=>{const [key,fn]=queue.entries().next().value;queue.delete(key);fn(now);};
 const stop=startVisibleFrameLoop(()=>ticks++,()=>resets++,doc,raf);
 assert.equal(queue.size,1);step(10);assert.equal(ticks,1);assert.equal(queue.size,1);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(queue.size,0);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(queue.size,1);
 step(10000);assert.equal(ticks,2);assert.equal(resets,2);stop();assert.equal(queue.size,0);
 doc.dispatchEvent(new Event('visibilitychange'));assert.equal(queue.size,0);
});
test('starting in a hidden page does not schedule frames',()=>{
 const doc=Object.assign(new EventTarget(),{hidden:true});
 const stop=startVisibleFrameLoop(()=>assert.fail(),()=>{},doc,{requestAnimationFrame:()=>assert.fail(),cancelAnimationFrame:()=>assert.fail()});
 stop();
});
test('system interruption releases active joystick, cleanup removes listeners',()=>{
 const win=new EventTarget();let pointer=1,events=0;
 const off=observeJoystickRelease(win,()=>pointer,()=>{pointer=null;events++;});
 win.dispatchEvent(new Event('blur'));assert.equal(events,1);
 win.dispatchEvent(new Event('pagehide'));assert.equal(events,1);
 pointer=2;win.dispatchEvent(new Event('pagehide'));assert.equal(events,2);
 off();pointer=3;win.dispatchEvent(new Event('blur'));assert.equal(events,2);
});
test('changing FPS cap immediately uses new schedule',()=>{
 const cap=new FramePaintLimiter();
 assert.equal(cap.due(100,30),true);assert.equal(cap.due(109,30),false);
 assert.equal(cap.due(110,120),true);assert.equal(cap.due(111,120),false);
 assert.equal(cap.due(119,120),true);
 assert.equal(cap.due(120,30),true);assert.equal(cap.due(130,30),false);
});
test('runner budget preserves auto raster density on FPS cap change',()=>{
 const budget=new RunnerFrameBudget();assert.equal(budget.pixelRatio(3,'auto'),1);
 assert.equal(budget.due(100,30),true);assert.equal(budget.due(110,60),true);
 assert.equal(budget.pixelRatio(3,'auto'),1);
});
