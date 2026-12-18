import test from 'node:test';
import assert from 'node:assert/strict';
import { revealExpeditionSequence } from '../app/expedition-reveal.ts';
import { RunnerGpuRenderer } from '../app/runner-gpu.ts';
import { observeJoystickRelease } from '../app/joystick-release.ts';
import { runnerSvgScene } from './helpers/runner-svg-dom.mjs';
import { fakeRunnerGl } from './helpers/runner-gpu-gl.mjs';

test('Hibiscus replays an interrupted signal and never consumes the hidden countdown', ({mock})=>{
 mock.timers.enable({apis:['setTimeout']});
 const doc=new EventTarget(),page=new EventTarget(),flashes=[];
 let finished=0;
 const setHidden=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'));};
 setHidden(true);
 const stop=revealExpeditionSequence([4,7,3,1],cell=>flashes.push(cell),()=>finished++,doc,page);
 mock.timers.tick(10000);assert.deepEqual(flashes,[]);assert.equal(finished,0);
 setHidden(false);mock.timers.tick(500);assert.deepEqual(flashes,[4]);
 mock.timers.tick(100);page.dispatchEvent(new Event('pagehide'));
 mock.timers.tick(10000);assert.deepEqual(flashes,[4,-1]);assert.equal(finished,0);
 page.dispatchEvent(new Event('pageshow'));mock.timers.tick(500);
 for(let i=0;i<3;i++){mock.timers.tick(480);mock.timers.tick(220);}
 mock.timers.tick(480);mock.timers.tick(319);assert.equal(finished,0);
 mock.timers.tick(1);
 assert.deepEqual(flashes,[4,-1,4,-1,7,-1,3,-1,1,-1]);assert.equal(finished,1);
 setHidden(true);setHidden(false);mock.timers.tick(10000);assert.equal(finished,1);
 stop();
});

test('exiting the arcade discards pending reveals and lifecycle listeners', ({mock})=>{
 mock.timers.enable({apis:['setTimeout']});
 const doc=new EventTarget(),page=new EventTarget(),flashes=[];
 doc.hidden=false;
 let finished=0;
 const stop=revealExpeditionSequence([2,1],value=>flashes.push(value),()=>finished++,doc,page);
 stop();page.dispatchEvent(new Event('pageshow'));doc.dispatchEvent(new Event('visibilitychange'));
 mock.timers.tick(10000);assert.deepEqual(flashes,[]);assert.equal(finished,0);
});

test('Run reports WebGL loss even before its first frame and never waits for restore', t=>{
 const oldDoc=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({})})};
 t.after(()=>{if(oldDoc===undefined)delete globalThis.document;else globalThis.document=oldDoc;});
 const gl=fakeRunnerGl();gl.getParameter=()=>2048;
 const source=node=>({
  localName:node.tag,attributes:[...node.attrs].map(([name,value])=>({name,value})),style:{length:0},
  id:node.id,children:node.children.map(source),hasAttribute:name=>node.attrs.has(name),closest:()=>null,
 });
 const svg=source(runnerSvgScene()),canvas=new EventTarget();
 canvas.getContext=()=>gl;
 canvas.getBoundingClientRect=()=>({width:360,height:780});
 let lost=0;
 const renderer=new RunnerGpuRenderer(svg,canvas,'test',true,()=>lost++);
 const event=new Event('webglcontextlost',{cancelable:true});
 canvas.dispatchEvent(event);assert.equal(event.defaultPrevented,false);
 assert.equal(renderer.unavailable,true);assert.equal(renderer.render(null,1),false);
 canvas.dispatchEvent(new Event('webglcontextlost'));assert.equal(lost,1);
 renderer.dispose();assert.equal(canvas.width,1);assert.equal(canvas.height,1);
});

test('global release fallback ignores another finger and releases the steering owner after interruption', ()=>{
 const win=new EventTarget();let pointer=12;
 const stop=observeJoystickRelease(win,()=>pointer,()=>{pointer=null;});
 const dispatchPointer=(name,id)=>win.dispatchEvent(Object.assign(new Event(name),{pointerId:id}));
 dispatchPointer('pointercancel',8);assert.equal(pointer,12);
 dispatchPointer('pointerup',12);assert.equal(pointer,null);
 pointer=13;win.dispatchEvent(new Event('pagehide'));assert.equal(pointer,null);
 pointer=14;dispatchPointer('pointercancel',14);assert.equal(pointer,null);
 stop();
});
