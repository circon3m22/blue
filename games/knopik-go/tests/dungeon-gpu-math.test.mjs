import test from 'node:test';
import assert from 'node:assert/strict';
import {groundTextureSize,groundClipRect} from '../app/dungeon-gpu-math.ts';
test('ground textures are bounded on oversized procedural maps',()=>{
 const s=groundTextureSize(12000,8000,4096);assert.ok(s.width<=4096&&s.height<=4096&&s.width*s.height<=6000000);
 assert.deepEqual(groundTextureSize(480,600,4096),{width:480,height:600});
});
test('GPU ground uses the same projected camera and centered meet as SVG',()=>{
 const world={x:0,y:0,w:480,h:600};
 assert.deepEqual(groundClipRect(world,world,480,600),[-1,1,2,-2]);
 assert.deepEqual(groundClipRect(world,world,960,600),[-.5,1,1,-2]);
 assert.deepEqual(groundClipRect(world,{x:120,y:150,w:480,h:600},480,600),[-1.5,1.5,2,-2]);
});
