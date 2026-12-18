import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`export {propInFront,islandPlantsNear} from './island/world';`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {propInFront,islandPlantsNear}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
test('original beach foot cutoff sorts the same tree behind and in front of Knopik',()=>{
 const p=islandPlantsNear(688,3890,4).find(x=>x.kind==='palm');assert(p);
 assert.equal(propInFront(p.y,{player:{y:p.y+12}}),false,'the tree stands behind the player');
 assert.equal(propInFront(p.y,{player:{y:p.y-2}}),false,'two projected pixels do not reorder the foot contact');
 assert.equal(propInFront(p.y,{player:{y:p.y-6}}),true,'Knopik is behind the rooted tree');
 assert.equal(propInFront(p.y,{}),false,'standalone rendered artwork has no actor split');
 assert.equal(propInFront(p.y,{player:{y:NaN}}),false);
});
test('seated Knopik, car body and cab use the car anchor rather than the elevated seat',()=>{
 const player={y:200},buggy={y:220,riding:true};
 assert.equal(propInFront(220,{player,buggy}),false,'the car body remains behind its separately composited driver');
 assert.equal(propInFront(208,{player,buggy}),false,'a tree behind the car never paints over the driver');
 assert.equal(propInFront(230,{player,buggy}),true,'a tree in front can mask both driver and cab');
 assert.equal(propInFront(220,{player,buggy:{...buggy,riding:false}}),true,'the parked car enters the world foreground with scenery');
});
