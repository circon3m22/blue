import test from "node:test";
import assert from "node:assert/strict";
import {HeldGamePointer,observeControlOrientation,observeGameInterruption,observeJoystickRelease} from "../app/joystick-release.ts";
test("pointer released outside joystick resets motion; unrelated secondary fingers do not",()=>{
 const win=new EventTarget();let id=41,releases=0;
 const off=observeJoystickRelease(win,()=>id,()=>{id=null;releases++;});
 const pointer=(type,pointerId)=>win.dispatchEvent(Object.assign(new Event(type),{pointerId}));
 pointer("pointerup",58);assert.equal(releases,0);
 pointer("pointerup",41);assert.equal(releases,1);assert.equal(id,null);
 id=55;pointer("pointercancel",55);assert.equal(releases,2);
 off();id=56;pointer("pointerup",56);assert.equal(releases,2);
});
test("Safari touchend/touchcancel fallback clears a missing pointerup and preserves ongoing multitouch",()=>{
 const win=new EventTarget();let id=73,count=0;
 const off=observeJoystickRelease(win,()=>id,()=>{id=null;count++;});
 win.dispatchEvent(Object.assign(new Event("touchend"),{touches:[{identifier:1}]}));
 assert.equal(count,0);
 win.dispatchEvent(Object.assign(new Event("touchend"),{touches:[]}));
 assert.equal(count,1);
 id=74;win.dispatchEvent(Object.assign(new Event("touchcancel"),{touches:[]}));
 assert.equal(count,2);off();
});

test("each held game control owns only its initiating finger",()=>{
 const held=new HeldGamePointer(),captures=new Set();
 const target={setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};
 const event=(pointerId,isPrimary,pointerType="touch",button=0)=>({button,pointerId,pointerType,isPrimary,currentTarget:target});
 assert.equal(held.press(event(21,false)),true,"attack can be the second finger");
 assert.equal(held.press(event(22,false)),false,"a third finger cannot replace a live hold");
 assert.equal(held.press(event(1,true,"mouse")),false,"mouse press does not take over a touch");
 assert.equal(held.release(22),false);
 assert.equal(held.id,21);
 assert.equal(held.captured,true);
 assert.equal(held.release(21),true);
 assert.equal(held.id,null);
 assert.equal(captures.size,0);
 assert.equal(held.press(event(23,true,"touch",2)),false);
 assert.equal(held.press(event(23,true)),true);
 assert.equal(held.press(event(24,true)),true,"new primary pointer can recover a stranded in-game pointer");
 assert.deepEqual([...captures],[24]);
});

test("cancel or lost capture outside a hold releases its own pointer only; touch fallback leaves mouse held",()=>{
 const win=new EventTarget();
 let id=9,touch=false;
 const off=observeJoystickRelease(win,()=>id,()=>{id=null;},()=>touch);
 win.dispatchEvent(Object.assign(new Event("touchcancel"),{touches:[]}));assert.equal(id,9);
 win.dispatchEvent(Object.assign(new Event("lostpointercapture"),{pointerId:8}));assert.equal(id,9);
 win.dispatchEvent(Object.assign(new Event("lostpointercapture"),{pointerId:9}));assert.equal(id,null);
 id=10;touch=true;win.dispatchEvent(Object.assign(new Event("touchcancel"),{touches:[]}));assert.equal(id,null);
 off();
});

test("interruptions pause independently of play/pause toggles and ignore return to the page",()=>{
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false});
 let paused=true,pauses=0;
 const stop=observeGameInterruption(win,doc,()=>{paused=true;pauses++;});
 win.dispatchEvent(new Event("blur"));
 doc.hidden=true;doc.dispatchEvent(new Event("visibilitychange"));
 assert.equal(paused,true);assert.equal(pauses,2);
 doc.hidden=false;doc.dispatchEvent(new Event("visibilitychange"));
 assert.equal(pauses,2);
 win.dispatchEvent(new Event("pagehide"));
 assert.equal(pauses,3);
 stop();win.dispatchEvent(new Event("blur"));assert.equal(pauses,3);
});

test("an orientation change clears active controls, and unmount removes its listener",()=>{
 const media=new EventTarget();
 let clears=0;
 const stop=observeControlOrientation(media,()=>clears++);
 media.dispatchEvent(new Event("resize"));assert.equal(clears,0);
 media.dispatchEvent(new Event("change"));assert.equal(clears,1);
 stop();media.dispatchEvent(new Event("change"));assert.equal(clears,1);
});

test('distinguishes a completed quick attack contact from pointer or system interruption',()=>{
 const win=new EventTarget(),calls=[];let id=41;
 const off=observeJoystickRelease(win,()=>id,()=>{id=null;calls.push('up');},()=>true,()=>{id=null;calls.push('cancel');});
 const send=(type,props={})=>win.dispatchEvent(Object.assign(new Event(type),props));
 send('pointerup',{pointerId:45});assert.deepEqual(calls,[]);
 send('pointerup',{pointerId:41});send('lostpointercapture',{pointerId:41});assert.deepEqual(calls,['up']);
 id=42;send('touchcancel',{touches:[]});id=43;send('lostpointercapture',{pointerId:43});
 id=44;send('pagehide');id=46;send('touchend',{touches:[]});
 assert.deepEqual(calls,['up','cancel','cancel','cancel','up']);off();
});
