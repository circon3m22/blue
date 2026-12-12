import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {dungeonGame} from './helpers/dungeon-fixtures.mjs';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
import {DungeonWindow} from '../app/dungeon-window.ts';
import {ADVENTURE_LEVELS} from '../app/adventure-levels.ts';
import {projectAdventureY} from '../app/adventure-projection.ts';
const {AdventureScene,AdventureRenderer}=await import('../app/adventure-artwork.tsx');

test('conservative screen bounds include visible scenery at every room and gate in all 35 levels',()=>{
 const window=new DungeonWindow();
 let removed=0;
 for(const level of ADVENTURE_LEVELS){
  const scenery=[...level.floors,...level.hazards,...level.solids];
  for(const anchor of [...level.rooms,...level.gates]){
   const x=anchor.x+anchor.w/2,y=projectAdventureY(anchor.y+anchor.h/2);
   for(const aspect of [320/900,390/600,844/390,16/9,32/9]){
    const h=Math.max(250,Math.min(800,480/aspect));
    const camera={x:x-240,y:y-h/2,w:480,h};
    window.update(camera,aspect);
    assert.equal(window.update(camera,aspect),false);
    const dx=Math.max(240,h*aspect/2),dy=Math.max(h/2,240/aspect);
    for(const r of scenery){
     if(window.intersects(r))continue;
     removed++;
     assert.ok(r.x+r.w<x-dx-64||r.x>x+dx+64||projectAdventureY(r.y+r.h)<y-dy-64||projectAdventureY(r.y)>y+dy+64);
    }
   }
  }
 }
 assert.ok(removed>0);
});

test('returning to a culled room restores its floor and current hazard phase, keeping broken scenery hidden',()=>{
 const e=dungeonGame(12);
 const svg=parseAdventureSvg(renderToStaticMarkup(h(AdventureScene,{area:'sewer',level:12})));
 const renderer=new AdventureRenderer(svg,true);
 renderer.resize(390,600);
 const visit=room=>{e.player.x=room.x+room.w/2;e.player.y=room.y+room.h/2;renderer.paint(e);};
 const level=e.levelData,hazard=level.hazards[0],room=level.rooms[hazard.room];
 const far=level.rooms.find(r=>Math.abs(r.x-room.x)>1000||Math.abs(r.y-room.y)>1350);
 const hazardNode=svg.querySelector('[data-dungeon-hazard="0"]');
 visit(room);
 assert.equal(hazardNode.getAttribute('display'),'inline');
 visit(far);
 assert.equal(hazardNode.getAttribute('display'),'none');
 const index=level.solids.findIndex(s=>s.breakable);
 assert.ok(index>=0);
 e.dungeon.destroyed[index]=true;
 e.time=2*hazard.period-hazard.offset-.6;
 if(hazard.kind==="mine")e.dungeon.mines[0].armedAt=e.time-1;
 visit(room);
 assert.equal(hazardNode.getAttribute('display'),'inline');
 assert.equal(hazardNode.querySelector('[data-hazard-active]').getAttribute('display'),'inline');
 assert.equal(svg.querySelector('[data-dungeon-floor="'+hazard.room+'"]').getAttribute('display'),'inline');
 visit(level.solids[index]);
 assert.equal(svg.querySelector('[data-dungeon-cover="'+index+'"]').getAttribute('display'),'none');
});
