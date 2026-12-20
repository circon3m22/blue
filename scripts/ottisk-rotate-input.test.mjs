import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const files=['levels.js','terrain.js','physics.js','mechanisms.js','later-levels.js','final-levels.js','epilogue.js','tutorial.js','impressions.js','game.js'];
const source=files.map(name=>fs.readFileSync(new URL('../games/ottisk/'+name,import.meta.url),'utf8')).join('\n').replace(/boot\(\);\s*$/,'reset();size();');

function fixture({coarse=true,width=390,height=844}={}){
  const element=()=>({open:false,width:0,height:0,addEventListener(){},setAttribute(){},getContext(){return {};},focus(){},close(){this.open=false;},showModal(){this.open=true;}});
  const elements=new Map(),document={hidden:false,querySelector(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},createElement:element,addEventListener(){}};
  const listeners={};
  const context=vm.createContext({document,OTTISK_LEVEL:13,innerWidth:width,innerHeight:height,devicePixelRatio:2,
    matchMedia:query=>({matches:query==='(any-pointer: coarse)'&&coarse}),window:{addEventListener(type,listener){listeners[type]=listener;}},
    requestAnimationFrame(){},GameSound:class{silence(){}play(){}activate(){}rolling(){}}});
  vm.runInContext(source,context);
  const run=code=>vm.runInContext(code,context);
  run(`
    let touches={active:false,vector:null,pouring:false}, releases=0;
    playUI={blocked:()=>false,touch:()=>touches,release(){releases++;touches={active:false,vector:null,pouring:false};},showStatus(){},showInk(){}};
  `);
  const key=(type,code,repeat=false)=>listeners[type]({
    code,key:code==='Space'?' ':code,repeat,target:{tagName:'CANVAS'},preventDefault(){},
  });
  return {run,key,viewport:(w,h)=>{context.innerWidth=w;context.innerHeight=h;run('size()');}};
}

test('rotating a phone cancels steering and stops spending ink until new contacts in chapter 13',()=>{
  const {run,viewport}=fixture();
  const start=run('drop.ink');
  run('touches={active:true,vector:{x:.5,y:.6},pouring:true};for(let i=0;i<5;i++)update();');
  const held=run('drop.ink');
  assert.ok(held<start);
  assert.equal(run('touchSteering && shedding'),true);
  viewport(844,390);
  assert.equal(run('releases===1 && !touches.active && !touches.pouring && !touchSteering && !shedding && target.x===drop.x && target.y===drop.y'),true);
  run('for(let i=0;i<24;i++)update()');
  assert.equal(run('drop.ink'),held);
  run('touches={active:true,vector:{x:-.4,y:.3},pouring:true};update()');
  assert.equal(run('touchSteering && shedding'),true);
  assert.ok(run('drop.ink')<held);
});

test('same-orientation resize preserves mobile contacts, and desktop orientation changes preserve keyboard input',()=>{
  const phone=fixture();
  phone.run('touches={active:true,vector:{x:.5,y:.6},pouring:true};update()');
  phone.viewport(390,775);
  assert.equal(phone.run('releases===0 && touches.active && shedding'),true);
  const desktop=fixture({coarse:false,width:1280,height:720});
  desktop.run("keys.add('ArrowDown');update();");
  desktop.viewport(600,800);
  assert.equal(desktop.run("releases===0 && keys.has('ArrowDown')"),true);
});

test('stale keyboard repeats after pausing or replaying neither spend ink nor steer',()=>{
  const {run,key}=fixture({coarse:false,width:844,height:390});
  key('keydown','Space');key('keydown','ArrowDown');run('for(let i=0;i<8;i++)update()');
  assert.equal(run("keyPour && shedding && keys.has('ArrowDown')"),true);
  run('suspend()');
  const held=run('drop.ink');
  key('keydown','Space',true);key('keydown','ArrowDown',true);
  run('for(let i=0;i<12;i++)update()');
  assert.equal(run("!keyPour && !shedding && keys.size===0"),true);
  assert.equal(run('drop.ink'),held);

  run('reset()');
  key('keydown','Space',true);key('keydown','ArrowDown',true);
  run('for(let i=0;i<12;i++)update()');
  assert.equal(run('drop.ink===topoLayout.initialInk && drop.y===spawn.y'),true);

  key('keyup','Space');key('keyup','ArrowDown');
  key('keydown','Space');key('keydown','ArrowDown');
  key('keydown','Space',true);key('keydown','ArrowDown',true);
  run('for(let i=0;i<12;i++)update()');
  assert.equal(run("keyPour && keys.has('ArrowDown') && drop.ink<topoLayout.initialInk && drop.y>spawn.y"),true);
});
