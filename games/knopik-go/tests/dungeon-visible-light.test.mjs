import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {setGraphicsQuality} from '../app/graphics-quality.ts';
import {dungeonVisibleCamera} from '../app/dungeon-window.ts';
import {dungeonGame} from './helpers/dungeon-fixtures.mjs';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
const {AdventureScene,AdventureRenderer}=await import('../app/adventure-artwork.tsx');

test('visible mobile world includes xMidYMid meet and overflow above and below the measured SVG',()=>{
 const camera={x:200,y:369.32,w:480,h:800};
 const visible=dungeonVisibleCamera(camera,375,750,{left:0,top:50,right:0,bottom:68});
 assert.ok(Math.abs(visible.y-225.32)<1e-10);
 assert.ok(Math.abs(visible.y+visible.h-1336.36)<1e-10);
 assert.equal(visible.x,200);
 assert.equal(visible.w,480);
 const wide=dungeonVisibleCamera({x:10,y:15,w:480,h:250},580,250);
 assert.deepEqual(wide,{x:-40,y:15,w:580,h:250});
});

test('ultra light and haze stay visible in non-adjacent rooms and under the mobile HUD',()=>{
 setGraphicsQuality('ultra');
 try{
  for(const sample of [
   {level:4,room:5,x:440,y:1060,light:2},
   {level:13,room:1,x:2080,y:1338,fog:31},
   {level:32,room:3,x:2080,y:1332,fog:42},
  ]){
   const {level,room,x,y,light,fog}=sample;
   const engine=dungeonGame(level),layout=engine.levelData;
   const svg=parseAdventureSvg(render(h(AdventureScene,{area:'sewer',level,layout})));
   const renderer=new AdventureRenderer(svg,true);
   const fit=(width,height,top,bottom)=>{
    svg.closest=()=>({getAttribute:()=> 'true',getBoundingClientRect:()=>({left:0,top:0,right:width,bottom:top+height+bottom})});
    svg.getBoundingClientRect=()=>({left:0,top,right:width,bottom:top+height});
    renderer.resize(width,height);renderer.paint(engine,true);
   };
   engine.room=room;Object.assign(engine.player,{x,y});
   fit(580,256,40,94);
   fit(375,750,50,68);
   if(light!==undefined){
    assert.ok(!layout.gates.some(g=>g.from===room&&g.to===light||g.to===room&&g.from===light));
    const details=svg.querySelectorAll(`[data-room-detail="${light}"]`);
    assert.ok(details.length>=5);
    assert.ok(details.every(node=>node.getAttribute('display')==='inline'));
   }
   if(fog!==undefined){
    const patch=svg.querySelector(`[data-haze-seed="${fog}"]`);
    assert.ok(patch);
    assert.equal(patch.getAttribute('display'),'inline');
    assert.notEqual(patch.parent.getAttribute('display'),'none');
   }
   assert.ok(svg.querySelectorAll('[data-ultra-feature="indirect-light"]').some(n=>n.getAttribute('display')==='none'),'far light is still culled');
  }
 }finally{setGraphicsQuality('medium');}
});
