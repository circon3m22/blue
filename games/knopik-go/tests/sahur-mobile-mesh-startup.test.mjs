import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {setGraphicsQuality} from '../app/graphics-quality.ts';
import {dungeonGame} from './helpers/dungeon-fixtures.mjs';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
import {resetSvgMetrics,svgMetrics} from './helpers/runner-svg-dom.mjs';
const {AdventureScene,AdventureRenderer}=await import('../app/adventure-artwork.tsx');

function scene(engine, opts={}) {
 const svg=parseAdventureSvg(render(h(AdventureScene,{area:'sewer',level:24,layout:engine.levelData,dungeonCameraLayers:true,...opts})));
 const renderer=new AdventureRenderer(svg,false,!!opts.desktop);
 svg.closest=()=>({getAttribute:()=> 'true',getBoundingClientRect:()=>({left:0,top:0,right:844,bottom:390})});
 svg.getBoundingClientRect=()=>({left:0,top:64,right:844,bottom:315.8125});
 renderer.resize(844,251.8125);
 const rigs=()=>svg.querySelectorAll('[data-enemy]').flatMap(a=>{
  const r=a.querySelector('[data-sahur-rig]');
  return r?[{id:Number(a.getAttribute('data-enemy')),display:a.getAttribute('display'),hrefs:r.querySelectorAll('[data-rig-part]').map(n=>n.getAttribute('href'))}]:[];
 });
 return {svg,renderer,rigs};
}
const hrefNormalize=hs=>hs.map(s=>s?.slice(s.indexOf('-sahur-'))??null);
const visible=arr=>arr.filter(r=>r.display==='inline');
const hidden=arr=>arr.filter(r=>r.display==='none');

test('solo mobile ultra links only visible Sahur meshes, then paints the same complete pose on the first frame of another room',()=>{
 setGraphicsQuality('ultra');
 try{
  const e=dungeonGame(24),on=scene(e),stock=scene(e,{dungeonCameraLayers:false});
  assert.equal(on.svg.getAttribute('data-defer-enemy-meshes'),'');
  assert.equal(stock.svg.getAttribute('data-defer-enemy-meshes'),null);
  assert(on.rigs().length>20);
  assert(on.rigs().every(r=>r.hrefs.every(s=>s===null)));
  assert(stock.rigs().every(r=>r.hrefs.every(Boolean)));
  on.renderer.paint(e,true);stock.renderer.paint(e,true);
  const a=on.rigs();
  assert(visible(a).length>0);
  assert(hidden(a).length>0);
  assert(hidden(a).every(r=>r.hrefs.every(s=>s===null)));
  assert(visible(a).every(r=>r.hrefs.every(Boolean)));
  assert.deepEqual(visible(a).map(r=>[r.id,hrefNormalize(r.hrefs)]),visible(stock.rigs()).map(r=>[r.id,hrefNormalize(r.hrefs)]));
  const b=e.levelData.rooms[1];e.room=1;Object.assign(e.player,{x:b.x+b.w/2,y:b.y+b.h*.72});
  resetSvgMetrics();on.renderer.paint(e,true);stock.renderer.paint(e,true);
  const c=on.rigs(), first=visible(c).filter(r=>a.find(x=>x.id===r.id)?.hrefs.every(s=>s===null));
  assert(first.length>0,'another room should exercise genuinely new meshes');
  assert.deepEqual(visible(c).map(r=>[r.id,hrefNormalize(r.hrefs)]),visible(stock.rigs()).map(r=>[r.id,hrefNormalize(r.hrefs)]));
  assert.equal(svgMetrics.created,0);
 }finally{setGraphicsQuality('medium');}
});

test('desktop, ordinary quality, and non-camera-layer routes retain eagerly linked rigs',()=>{
 for(const [quality,opts] of [['ultra',{desktop:true}],['ultra',{dungeonCameraLayers:false}],['medium',{}],['low',{}]]){
  setGraphicsQuality(quality);
  try{
   const a=scene(dungeonGame(24),opts);
   assert.equal(a.svg.getAttribute('data-defer-enemy-meshes'),null);
   assert(a.rigs().every(r=>r.hrefs.every(Boolean)));
  }finally{setGraphicsQuality('medium');}
 }
});
