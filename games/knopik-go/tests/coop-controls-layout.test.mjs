import './helpers/tsx-loader.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
const {CoopGameControls}=await import('../app/coop-controls.tsx');
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
import {readFileSync} from 'node:fs';

const render=cape=>parseAdventureSvg(renderToStaticMarkup(React.createElement(CoopGameControls,{cape,disabled:false,dodgeReady:true,energyReady:true,weapon:'fist',interaction:'Помочь · держи E',controls:{set(){},dodge(){},energy(){}},onPause(){}})));

test('cape power and held help are separate buttons inside one utility grid item',()=>{
 const root=render(true),row=root.querySelector('[class="coop-utility-actions has-cape"]');
 assert.ok(row);assert.equal(row.children.length,2);
 assert.ok(row.children[0].getAttribute('class').includes('adventure-interact'));
 assert.equal(row.children[1].getAttribute('class'),'coop-energy');
 assert.equal(row.children[1].getAttribute('type'),'button');
 assert.equal(render(false).querySelector('[class="coop-utility-actions"]').children.length,1);
 // Shared controls assign grid row 1 to all adventure-interact nodes. The cape
 // must not carry that class, and its wrapper must override those child areas.
 const css=readFileSync(new URL('../app/coop.css',import.meta.url),'utf8');
 assert.match(css,/\.coop-utility-actions\.has-cape\{grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/\.coop-utility-actions>button\{grid-area:auto/);
 assert.match(css,/orientation:landscape[\s\S]*\.coop-utility-actions\{grid-column:1;grid-row:2/);
});


test('co-op secondary pause follows held pointer ownership, release-inside and cancel semantics',async()=>{
 const game=readFileSync(new URL('../app/coop-game.tsx',import.meta.url),'utf8');
 const controls=readFileSync(new URL('../app/coop-controls.tsx',import.meta.url),'utf8');
 assert.match(controls,/heldTouchIds\.clear\(\);for\(const pointer of \[movement,attack,interact\]\)if\(pointer\.touch&&pointer\.id!==null\)heldTouchIds\.add\(pointer\.id\)/);
 assert.match(game,/<CoopGameControls[^>]*heldTouchIds=\{heldTouchIds\}/);
 assert.match(game,/secondaryPauseGesture\(pausePointer,pauseClickPointer,id=>!chromeHidden&&Array\.from\(heldTouchIds\)\.some\(active=>active!==id\),pause\)/);
 assert.match(game,/onPause=\{pauseFromHud\} secondaryPauseTouch=\{secondaryPauseTouch\}/);
 const {HeldGamePointer}=await import('../app/joystick-release.ts');
 const {secondaryPauseGesture,pauseGestureClickWasHandled}=await import('../app/game-play-hud.tsx');
 const owner=new HeldGamePointer(),pausePointer=new HeldGamePointer(),heldTouchIds=new Set(),lastTouch={current:null},captures=new Set();
 const target={setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),getBoundingClientRect:()=>({left:0,top:0,right:44,bottom:44})};
 let paused=0,concealed=false;
 const handlers=secondaryPauseGesture(pausePointer,lastTouch,id=>!concealed&&Array.from(heldTouchIds).some(active=>active!==id),()=>{paused++;});
 const e=(id,change={})=>({pointerId:id,pointerType:'touch',isPrimary:id===1,button:0,clientX:22,clientY:22,currentTarget:target,preventDefault(){},...change});
 const click=event=>{if(!pauseGestureClickWasHandled(lastTouch.current,event))paused++;};
 handlers.onPointerDown(e(1));handlers.onPointerUp(e(1));click(e(1));assert.equal(paused,1,'ordinary first-touch click preserved');
 owner.press(e(1));heldTouchIds.add(owner.id);
 handlers.onPointerDown(e(2));handlers.onPointerUp(e(2));click(e(2));assert.equal(paused,2,'secondary pause once');
 handlers.onPointerDown(e(3));handlers.onPointerMove(e(3,{clientX:45}));handlers.onPointerUp(e(3));click(e(3));assert.equal(paused,2,'dragging off cannot pause');
 handlers.onPointerDown(e(4));handlers.onPointerCancel(e(4));handlers.onPointerUp(e(4));assert.equal(paused,2);
 handlers.onPointerDown(e(5));pausePointer.release();handlers.onPointerUp(e(5));assert.equal(paused,2,'interrupted capture released');
 concealed=true;handlers.onPointerDown(e(6));handlers.onPointerUp(e(6));assert.equal(paused,2);
 owner.release();heldTouchIds.clear();click({pointerType:'mouse',pointerId:2});click({});assert.equal(paused,4);assert.equal(captures.size,0);
});
