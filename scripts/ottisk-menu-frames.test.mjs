import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import test from 'node:test';

const script=await readFile(new URL('../games/ottisk/menu.js',import.meta.url),'utf8');

function menu(seen){
  const pending=new Map(),nodes=new Map(),noop=()=>{};
  let id=0;
  const canvas=new Proxy({}, {get:()=>noop});
  const node=()=>({
    open:false,events:new Map(),getContext:()=>canvas,getBoundingClientRect:()=>({width:400}),
    addEventListener(name,fn){this.events.set(name,fn);},matches:()=>false,append:noop,
    showModal(){this.open=true;},
    close(){this.open=false;this.events.get('close')?.();},
  });
  const doc=Object.assign(node(),{
    hidden:false,body:Object.assign(node(),{append(item){nodes.set(item.id,item);}}),
    getElementById(key){if(key==='ottisk-stage')return nodes.get(key);if(!nodes.has(key))nodes.set(key,node());return nodes.get(key);},
    createElement:node,querySelector:node,querySelectorAll:()=>[],
  });
  const win=node();
  const context=createContext({
    document:doc,window:win,innerHeight:500,innerWidth:800,devicePixelRatio:1,
    localStorage:{},matchMedia:()=>({matches:false}),paperStock:{},tau:2*Math.PI,
    scarlet:'red',inkBlack:'black',parchment:'white',pigments:{},chapters:[{url:'level1.html'}],
    readPreference:(key,base)=>key==='opening-v3'?String(+seen):base,writePreference:noop,
    campaignProgress:()=>({unlocked:0,completed:[]}),
    ContourField:class {warp={update:noop};},ContourPainting:class {prepare(){}draw(){}},
    ring:noop,glint:noop,ticks:noop,screw:noop,gear:noop,droplet:noop,line:noop,box:noop,
    setTimeout:()=>1,clearTimeout:noop,
    OttiskCinema:{fullscreen:noop,show(){doc.getElementById('cinema').showModal();}},
    requestAnimationFrame(fn){pending.set(++id,fn);return id;},
    cancelAnimationFrame(key){pending.delete(key);},
  });
  runInContext(script,context);
  return {pending,doc,get:key=>doc.getElementById(key),run:js=>runInContext(js,context)};
}

test('the first-visit splash and movie leave no background frame requests',()=>{
  const x=menu(false);
  assert.equal(x.get('splash').open,true);
  assert.equal(x.pending.size,0);
  x.get('splash').onclick();
  assert.equal(x.get('cinema').open,true);
  assert.equal(x.pending.size,0);
  x.get('cinema').close();
  assert.equal(x.pending.size,1);
});

test('movies and stages stop an existing loop; only a visible menu can restart it',()=>{
  const x=menu(true);
  assert.equal(x.pending.size,1);
  x.run("showFilm('prologue')");
  assert.equal(x.pending.size,0);
  x.doc.hidden=true;
  x.get('cinema').close();
  assert.equal(x.pending.size,0);
  x.doc.hidden=false;
  x.doc.events.get('visibilitychange')();
  assert.equal(x.pending.size,1);
  x.run("enterLevel('level1.html')");
  assert.equal(x.pending.size,0);
  x.doc.events.get('visibilitychange')();
  assert.equal(x.pending.size,0);
});
