import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraPlaneGeometry,cameraPlaneShift,DungeonCameraPlane} from '../app/dungeon-camera-plane.ts';

const rect=(x,y,w,h)=>({left:x,top:y,right:x+w,bottom:y+h,width:w,height:h});
const large=rect(0,0,844,390),short=rect(0,0,568,320),live=rect(0,80,844,224);
const first={x:-140.125,y:105.21,w:480,h:250};
function fakePlane(dpr=2,css=true){
 const attrs=new Map(),sets=[];
 const plane={
  ownerDocument:{defaultView:{devicePixelRatio:dpr,CSS:{supports:()=>css}}},
  style:{},
  getAttribute:k=>attrs.get(k)??null,
  setAttribute:(k,v)=>{sets.push([k,v]);attrs.set(k,v);},
 };
 return {plane,sets};
}

test('the mobile scenery surface reserves only the viewport and a fixed compositor apron',()=>{
 const g=cameraPlaneGeometry(live,large,2);
 assert.equal(g.clip,'inset(-180px -100px -186px -100px)');
 assert.equal(g.pixels,2088*1180);
 const s=cameraPlaneGeometry(rect(0,65,568,160),short,2);
 assert.equal(s.pixels,1536*1040);
 assert.equal(cameraPlaneGeometry(live,large,NaN).pixels,1044*590);
});

test('screen translation retains the same meet projection even at a negative camera origin',()=>{
 const target={...first,x:first.x+35.5,y:first.y-24.25};
 const {x,y,rebase}=cameraPlaneShift(first,target,844,224);
 const scale=224/250;
 assert.equal(x,-35.5*scale);
 assert.equal(y,24.25*scale);
 assert.equal(rebase,false);
 assert.equal(cameraPlaneShift(first,{...first,x:first.x+100},844,224).rebase,true);
 assert.equal(cameraPlaneShift(first,{...first,h:320},844,224).rebase,true);
});

test('motion updates only the static transform inside an anchor; the same vector layer works without a ground texture',()=>{
 const {plane,sets}=fakePlane();
 const camera=new DungeonCameraPlane(plane);
 assert.equal(camera.canComposite,false);
 camera.resize(live,large);
 assert.equal(camera.canComposite,true);
 camera.paint(first);
 const firstBox=plane.getAttribute('viewBox');
 assert.equal(firstBox,'-140.13 105.21 480 250.00');
 assert.equal(plane.style.transform,'translate3d(0,0,0)');
 assert.equal(plane.style.willChange,'transform');
 camera.paint({...first,x:-134.13,y:107.21});
 assert.equal(plane.getAttribute('viewBox'),firstBox);
 assert.match(plane.style.transform,/translate3d\(-5\.37/);
 assert.equal(sets.filter(([k,v])=>k==='viewBox'&&v===firstBox).length,1);
 camera.reset();
 assert.equal(plane.getAttribute('viewBox'),'-134.13 107.21 480 250.00');
 assert.equal(plane.style.willChange,'');
 assert.equal(plane.style.clipPath,'');
 assert.equal(plane.style.transform,'');
});

test('resize, extreme pixel density, and unsupported clipping fall back without retaining the old translated layer',()=>{
 const a=fakePlane();
 const camera=new DungeonCameraPlane(a.plane);
 camera.resize(live,large);
 camera.paint(first);
 camera.paint({...first,x:-135});
 assert.notEqual(a.plane.style.transform,'');
 camera.resize(rect(0,65,568,160),short);
 camera.paint({...first,x:-130});
 assert.equal(a.plane.getAttribute('viewBox'),'-130.00 105.21 480 250.00');
 assert.equal(a.plane.style.transform,'translate3d(0,0,0)');
 assert.equal(a.plane.style.clipPath,'inset(-165px -100px -195px -100px)');
 for(const fallback of [fakePlane(4),fakePlane(2,false)]){
  const c=new DungeonCameraPlane(fallback.plane);
  c.resize(live,large);
  assert.equal(c.canComposite,false);
  c.paint(first);
  assert.equal(fallback.plane.getAttribute('viewBox'),'-140.13 105.21 480 250.00');
  assert.equal(fallback.plane.style.willChange,undefined);
 }
});
