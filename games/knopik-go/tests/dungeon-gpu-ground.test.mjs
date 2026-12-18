import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {groundClipRect} from '../app/dungeon-gpu-math.ts';
import {ADVENTURE_DEPTH} from '../app/adventure-projection.ts';
import {fakeRunnerGl} from './helpers/runner-gpu-gl.mjs';
const {DungeonGpuGround}=await import('../app/dungeon-gpu-ground.ts');

test('moving hybrid ground draws the same clip without repeating viewport, clear-color or SVG mode updates',()=>{
 const gl=fakeRunnerGl();
 Object.assign(gl,{getAttribLocation:()=>0,getParameter:()=>4096,getError:()=>0,NO_ERROR:0,isContextLost:()=>false});
 gl.uniform4f=(...args)=>gl.calls.push({name:'uniform4f',args});
 gl.uniform4fv=(uniform,data)=>gl.calls.push({name:'uniform4f',args:[uniform,...data]});
 const writes=[],attrs=new Map(),events=new Map(),styles={};
 let hidden=true,view={left:0,top:0,width:390,height:700};
 let measure=()=>{};
 const canvas={style:styles,width:300,height:150,get hidden(){return hidden;},set hidden(v){writes.push(['hidden',v]);hidden=v;},
  getContext:()=>gl,setAttribute(){},addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:k=>events.delete(k),remove(){writes.push(['remove']);}};
 const parent={insertBefore(){},getBoundingClientRect:()=>view};
 const ownerDocument={createElement:()=>canvas,createElementNS:()=>({setAttribute(){},appendChild(){}})};
 class Svg{
  parentElement=parent;ownerDocument=ownerDocument;
  closest(){return null;}
  getBoundingClientRect(){return view;}
  querySelector(q){return q==='[data-dungeon-gpu-ground]'?{}:null;}
  querySelectorAll(){return [];}
  setAttribute(k,v){writes.push([k,v]);attrs.set(k,v);}
  removeAttribute(k){attrs.delete(k);}
 }
 let loaded=()=>{};
 const globals={window:{devicePixelRatio:1.5},SVGSVGElement:Svg,XMLSerializer:class{serializeToString(){return '<svg/>';}},
  Image:class{set src(_url){loaded=()=>this.onload();}},ResizeObserver:class{constructor(fn){measure=fn;}observe(){}disconnect(){} }};
 const original=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 Object.assign(globalThis,globals);
 try{
  const svg=new Svg(),ground=DungeonGpuGround.create(svg,{bounds:{x:-100,w:1600},height:1800});
  assert.ok(ground);
  assert.equal(canvas.hidden,true);
  const camera={x:22,y:45,w:480,h:700*480/390};
  ground.paint(camera,view.width,view.height);
  assert.equal(attrs.has('data-dungeon-gpu'),false);
  loaded();
  const count=name=>gl.calls.filter(c=>c.name===name).length;
  for(let i=0;i<120;i++)ground.paint({...camera,x:camera.x+i/4},view.width,view.height);
  ground.paint({...camera,x:camera.x+119/4},view.width,view.height);
  assert.equal(count('drawArrays'),120);
  assert.equal(count('clear'),120);
  assert.equal(count('viewport'),1);
  assert.equal(count('clearColor'),1);
  assert.deepEqual(writes.filter(([key,v])=>key==='data-dungeon-gpu'||key==='hidden'&&v===false),[['hidden',false],['data-dungeon-gpu','ready']]);
  const box={...camera,x:camera.x+119/4,h:Number(camera.h.toFixed(2))};
  assert.deepEqual(gl.calls.filter(c=>c.name==='uniform4f').at(-1).args,['rect',...groundClipRect({x:-100,y:0,w:1600,h:1800*ADVENTURE_DEPTH},box,390,700)]);
  view={left:0,top:0,width:700,height:390};
  measure();
  ground.paint(camera,view.width,view.height);
  assert.equal(count('viewport'),2);
  assert.deepEqual(gl.calls.filter(c=>c.name==='viewport').at(-1).args,[0,0,1050,585]);
  assert.equal(count('drawArrays'),121);
  let prevented=false;
  events.get('webglcontextlost')({preventDefault(){prevented=true;}});
  assert.equal(prevented,true);
  assert.equal(attrs.has('data-dungeon-gpu'),false);
  assert.equal(writes.at(-1)[0],'remove');
  ground.paint(camera,view.width,view.height);
  assert.equal(count('drawArrays'),121);
 }finally{
  for(const [key,descriptor] of Object.entries(original)){
   if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
 }
});
