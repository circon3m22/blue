import test from 'node:test';
import assert from 'node:assert/strict';
import {groundTextureSize,groundClipRect,groundSurface} from '../app/dungeon-gpu-math.ts';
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

test('GPU ground extends beneath mobile HUD and controls without changing the SVG camera',()=>{
 const viewport={x:0,y:100,w:400,h:560},layout={x:0,y:0,w:400,h:860};
 assert.deepEqual(groundSurface(viewport,layout),layout);
 const box={x:0,y:0,w:400,h:560},world={x:0,y:-100,w:400,h:860};
 const clip=groundClipRect(world,box,400,860,viewport);
 assert.deepEqual(clip,[-1,1,2,-2]);
 const scene=groundClipRect(box,box,400,860,viewport);
 assert.equal(scene[0],-1);assert.ok(Math.abs(scene[1]-(1-200/860))<1e-12);
 assert.ok(Math.abs(scene[3]+1120/860)<1e-12);
});
test('desktop viewport and layout use one identical surface',()=>{
 const rect={x:0,y:0,w:1280,h:720};assert.deepEqual(groundSurface(rect,rect),rect);
});
