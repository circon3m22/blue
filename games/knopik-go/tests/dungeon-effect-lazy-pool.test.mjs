import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {setGraphicsQuality} from '../app/graphics-quality.ts';
import {dungeonGame} from './helpers/dungeon-fixtures.mjs';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
import {SvgNode} from './helpers/runner-svg-dom.mjs';
const {DungeonRenderer}=await import('../app/dungeon-renderer.ts');
const {DungeonEffectsArtwork}=await import('../app/dungeon-combat-art.tsx');
const snapshot=n=>[n.tag,[...n.attrs].sort(),n.children.filter(k=>k.getAttribute('display')!=='none').map(snapshot)];
function fixture(deferSlots){
 const svg=parseAdventureSvg(render(h('svg',null,h(DungeonEffectsArtwork,{deferSlots}))));
 const prototype=svg.querySelector('[data-dungeon-effect-prototype]');
 // This bounded SVG DOM doesn't implement the browser's native cloneNode.
 function copy(source){const result=new SvgNode(source.tag);result.attrs=new Map(source.attrs);result.append(...source.children.map(copy));return result;}
 for(const child of prototype?.children??[])child.cloneNode=deep=>{assert.equal(deep,true);return copy(child);};
 return {renderer:new DungeonRenderer(svg),slots:svg.querySelectorAll('[data-dungeon-effect]'),svg};
}
test('mobile effect pool preserves every concurrent pose, slot reuse, hidden time and preset detail',()=>{
 try{for(const quality of ['low','medium','ultra']){
  setGraphicsQuality(quality);const e=dungeonGame(24),lazy=fixture(true),stock=fixture(false);
  assert.equal(lazy.slots.length,36);assert.equal(lazy.slots.filter(n=>n.children.length).length,2);
  const camera={x:0,y:0,w:640,h:480};const draw=()=>{lazy.renderer.paint(e,camera);stock.renderer.paint(e,camera);};
  const kinds=['blast','spark','dash','heal','shell','hit'];
  for(let i=0;i<36;i++)Object.assign(e.effects.pool[i],{active:true,kind:kinds[i%6],x:100000,y:100000,radius:36,age:.14,seed:i+1});
  draw();assert.equal(lazy.slots.filter(n=>n.children.length).length,2);
  for(let round=0;round<6;round++){
   for(let i=0;i<36;i++)Object.assign(e.effects.pool[i],{kind:kinds[(i+round)%6],x:120+i,y:130,age:.14});
   draw();assert.deepEqual(lazy.slots.map(snapshot),stock.slots.map(snapshot));
  }
  assert.equal(lazy.slots.reduce((sum,n)=>sum+n.children.length,0),stock.slots.reduce((sum,n)=>sum+n.children.length,0));
  const root=lazy.slots[3].children[0];e.effects.reset();draw();
  assert(lazy.slots.every(n=>n.getAttribute('display')==='none'));
  for(const f of e.effects.pool)f.active=true;draw();assert.equal(root,lazy.slots[3].children[0]);
 }}finally{setGraphicsQuality('medium');}
});
