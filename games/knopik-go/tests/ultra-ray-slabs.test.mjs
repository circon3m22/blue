import test from 'node:test';
import assert from 'node:assert/strict';
import {lightRayDistance} from '../app/ultra-light-geometry.ts';

// Reference ray/slab implementation from the pre-optimization renderer.
function referenceDistance(p,dx,dy,r){
 let near=-Infinity,far=Infinity;
 for(const [origin,direction,min,max] of [[p.x,dx,r.x,r.x+r.w],[p.y,dy,r.y,r.y+r.h]]){
  if(Math.abs(direction)<1e-10){if(origin<min||origin>max)return Infinity;continue;}
  const a=(min-origin)/direction,b=(max-origin)/direction;
  near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
 }
 return far>=Math.max(0,near)?Math.max(0,near):Infinity;
}

test('scalar light-ray slabs preserve exact entry distances, grazing and near-parallel thresholds',()=>{
 const r={x:-12,y:14,w:25,h:40};
 const dxs=[-1,-1e-10,-1e-11,0,1e-11,1e-10,1];
 const dys=[-1,-1e-10,-1e-11,0,1e-11,1e-10,1];
 for(const x of [r.x-1,r.x,0,r.x+r.w,r.x+r.w+1])for(const y of [r.y-1,r.y,20,r.y+r.h,r.y+r.h+1]){
  const p={x,y};
  for(const dx of dxs)for(const dy of dys)assert.equal(lightRayDistance(p,dx,dy,r),referenceDistance(p,dx,dy,r));
 }
 let seed=127;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 for(let i=0;i<5000;i++){
  const p={x:random()*400-200,y:random()*400-200};
  const rect={x:random()*200-100,y:random()*200-100,w:random()*80,h:random()*80};
  const angle=random()*Math.PI*2,dx=Math.cos(angle),dy=Math.sin(angle);
  assert.equal(lightRayDistance(p,dx,dy,rect),referenceDistance(p,dx,dy,rect));
 }
});
