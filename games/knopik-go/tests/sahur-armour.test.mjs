import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
const { SahurArmorPart,SahurBossPulse }=await import('../app/sahur-armor-art.tsx');
const draw=(props)=>render(h(SahurArmorPart,{part:'body',kind:'armored',view:'front',zone:1,...props}));
const outline=(markup)=>[...markup.matchAll(/ d="([^"]+)"/g)].map(m=>m[1]).join('|');

test('zone bosses have seven different hand-pixelled silhouettes, not seven tints',()=>{
 const ordinary=outline(draw({}));
 const bosses=Array.from({length:7},(_,i)=>outline(draw({kind:'boss',zone:i+1})));
 assert.equal(new Set([ordinary,...bosses]).size,8);
 for(const kind of ['armored','boss'])for(const zone of (kind==='boss'?[1,2,3,4,5,6,7]:[1])){
  const front=draw({kind,zone}),rear=draw({kind,zone,view:'back'});
  assert.notEqual(outline(front),outline(rear),'rear plates have their own construction');
  assert.doesNotMatch(front+rear,/<image|<filter|<animate|NaN|undefined/);
 }
});

test('guard greaves and pauldrons are attached only to their own bones; no armour leaks to scouts',()=>{
 for(const part of ['body','legFar','legNear','armFar','weapon']){
  assert.notEqual(draw({part}), '');assert.equal(draw({kind:'grunt',part}), '');
 }
 assert.notEqual(draw({part:'legFar'}),draw({part:'legNear'}));
 assert.notEqual(draw({part:'armFar'}),draw({part:'weapon'}));
});

test('the first chief has no shoulder pulse, later chiefs aim it with their view',()=>{
 const pulse=(zone,view)=>render(h(SahurBossPulse,{zone,view}));
 assert.equal(pulse(1,'front'),'');
 for(const view of ['front','quarter','side','away','back'])assert.ok(pulse(3,view).includes('data-sahur-boss-pulse'));
 assert.notEqual(pulse(7,'front'),pulse(7,'back'));
});

test('front armour frames rather than repainting the reference eyes, nose and teeth',()=>{
 const landmarks=[[-14,-59,15,-44],[-3,-48,4,-39],[-12,-36,12,-27]];
 const variants=[draw({}),...Array.from({length:7},(_,i)=>draw({kind:'boss',zone:i+1}))];
 for(const armour of variants){
  const blocks=[...outline(armour).matchAll(/M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+Z/g)];
  assert.ok(blocks.length>10);
  for(const [,sx,sy,sw,sh] of blocks){
   const [x,y,w,height]=[sx,sy,sw,sh].map(Number);
   for(const [left,top,right,bottom] of landmarks)
    assert.ok(x+w<=left||x>=right||y+height<=top||y>=bottom,`armour at ${x}/${y} must not cover an expression landmark`);
  }
 }
});
