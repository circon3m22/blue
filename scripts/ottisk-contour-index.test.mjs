import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
class RecordedPath {
  constructor(){this.commands=[];}
  moveTo(...p){this.commands.push(['M',...p]);}
  lineTo(...p){this.commands.push(['L',...p]);}
  quadraticCurveTo(...p){this.commands.push(['Q',...p]);}
  closePath(){this.commands.push(['Z']);}
}
const src=readFileSync(new URL('../games/ottisk/terrain.js',import.meta.url),'utf8');
const context=vm.createContext({Path2D:RecordedPath});
vm.runInContext(src+'\n globalThis.Painting=ContourPainting;',context);
const painter=Object.create(context.Painting.prototype);painter.field={step:6};
const cross=(values,nx,ny,level)=>{
  const out=[];
  for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
    const q=y*nx+x;
    const v=[values[q],values[q+1],values[q+nx+1],values[q+nx]];
    if(v.some(z=>z>level)&&v.some(z=>!(z>level)))out.push(q);
  }
  return out;
};
const prove=(values,nx,ny,start,interval,n)=>{
  const index=painter.contourCells(values,nx,ny,start,interval,n);
  for(let i=0;i<n;i++){
    const level=start+i*interval;
    // Nonfinite cells may conservatively be included. A finite cell must be
    // indexed iff the legacy marching-squares bitmask actually crosses it.
    const candidates=Array.from(index[i]);
    const finite=q=>[values[q],values[q+1],values[q+nx],values[q+nx+1]].every(Number.isFinite);
    assert.deepEqual(candidates.filter(finite),cross(values,nx,ny,level).filter(finite));
    assert.deepEqual([...candidates].sort((a,b)=>a-b),candidates,'same row-major order');
    const legacy=painter.contour(values,nx,ny,level).commands;
    const indexed=painter.contour(values,nx,ny,level,index[i]).commands;
    assert.deepEqual(indexed,legacy,'identical Path2D command order at '+level);
  }
};
test('index preserves strict threshold crossings, marching-squares saddles, and contour path command order',()=>{
  prove(new Float32Array([-8,0,8,16, 8,0,-8,-16, 16,0,16,0, -8,8,0,8]),4,4,-24,8,8);
  prove(new Float32Array([0,1.401298464e-45, -1.401298464e-45,0]),2,2,-512,8,89);
  let seed=684913;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const w=131,h=87,values=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)values[y*w+x]=42*Math.sin(x/12)+22*Math.cos(y/11)+(random()-.5)*8;
  prove(values,w,h,-96,6,36);
});
test('unknown or nonfinite samples fall back to the original conservative per-cell bitmask',()=>{
  prove(new Float32Array([NaN,8,16, -16,Infinity,-8, -Infinity,0,8]),3,3,-24,8,8);
});
test('level index avoids scanning a broad uniform interior for every contour level',()=>{
  const w=525,h=851,values=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)values[y*w+x]=x*.5+Math.sin(y/30)*3-200;
  const buckets=painter.contourCells(values,w,h,-512,8,89);
  const visits=buckets.reduce((sum,c)=>sum+c.length,0);
  assert(visits<(w-1)*(h-1)*2,'each cell visits only actual crossing levels');
});

test('pathological fields bound the transient index and use the exact legacy fallback',()=>{
  const w=100,h=100,values=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)values[y*w+x]=(x+y)%2?1000:-1000;
  assert.equal(painter.contourCells(values,w,h,-512,8,89),null);
  assert(painter.contour(values,w,h,0,null).commands.length>0);
});
