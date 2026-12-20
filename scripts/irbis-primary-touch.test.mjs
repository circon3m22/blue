import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const dir=new URL('../games/irbis-game/',import.meta.url);
const [game,course]=await Promise.all(['game.js','touch-course.js'].map(x=>readFile(new URL(x,dir),'utf8')));
const move=game.slice(game.indexOf('  function move(event)'),game.indexOf('  document.addEventListener("keydown"'));
const sweep=game.slice(game.indexOf('  function sweepHover('),game.indexOf('  function routeBoard('));

function bind(){
  const win={},view={},actions=[],box={left:0,top:0,right:1280,bottom:720,width:1280,height:720};
  const attach=list=>({addEventListener:(type,fn)=>{list[type]=fn;}});
  const ctx={window:attach(win),document:attach({}),viewport:{...attach(view),getBoundingClientRect:()=>box},portrait:attach({}),
    performance:{now:()=>1},width:1280,blockedUntil:0,rotatedAway:false,touchDevice:true,scene:{data:{}},
    armed:false,cursor:null,musicBlocked:false,muted:true,suppressTouchClick:false,
    queueRefraction(){},drawRefraction(){},protect(){},styleStart(){},syncPhone(){},resetControl(){},
    routeBoard:()=>true,ctrlActive:()=>false,worldPoint:(x,y)=>({x,y}),height:720,secondaryTouch:e=>e.pointerType==='touch'&&!e.isPrimary,
    routeProbe(){return false;},trackMovement:(a,b)=>actions.push(['motion',a.x,b.x]),
    clearPointer:()=>{ctx.cursor=null;},abandonRoute:()=>{ctx.trail.reset();ctx.cursor=null;},
    startRoute:(id,x,y)=>ctx.trail.start(id,ctx.scene,{x,y}),
    checkHover:()=>false,matching:()=>ctx.target,
    goalLink:()=>true,finish:()=>actions.push(['finish']),trigger:()=>false};
  runInNewContext(course,ctx);
  ctx.trail=ctx.window.createIrbisTouchCourse();
  runInNewContext(sweep+'\n'+move,ctx);
  const event=(type,id,x,{primary=true,kind='touch',buttons=1}={})=>
    (view[type]??win[type])({type,pointerType:kind,pointerId:id,isPrimary:primary,clientX:x,clientY:490,buttons,relatedTarget:null});
  return {ctx,event,actions};
}

test('only the contact that took the crystal can move it; another finger cannot release it',()=>{
  const {ctx,event,actions}=bind();
  event('pointerdown',1,140);
  event('pointermove',1,153);
  event('pointerdown',2,1190,{primary:false});
  event('pointermove',2,1200,{primary:false});
  event('pointerup',2,1200,{primary:false});
  event('pointercancel',2,1200,{primary:false});
  event('pointermove',1,161);
  assert.deepEqual(actions,[['motion',140,153],['motion',153,161]]);
  assert.equal(ctx.trail.owns(1),true);
  event('pointerup',1,161);
  assert.equal(ctx.trail.current(),null);
});

test('release, cancellation, and a synthetic compatibility click cannot finish a mobile board',()=>{
  for(const done of ['pointerup','pointercancel']){
    const {ctx,event,actions}=bind();
    ctx.target={id:'crystal',click:{dest:7}};
    event('click',1,1100,{kind:'mouse',buttons:0});
    event('pointerdown',1,140);
    event('pointermove',1,160);
    event(done,1,160);
    event('click',1,1100,{kind:'mouse',buttons:0});
    event('pointermove',1,1100);
    assert.deepEqual(actions,[['motion',140,160]]);
    assert.equal(ctx.trail.current(),null);
  }
});

test('rapid movement is tested across the interior rather than just at the endpoint',()=>{
  const {ctx}=bind(),samples=[];
  runInNewContext(sweep,ctx);
  ctx.samples=samples;
  vmSweep(ctx);
  assert.ok(samples.length>500);
  assert.ok(samples.at(-1)>=510 && samples.at(-1)<=511);
  assert.ok(samples.every((x,i)=>i===0||x-samples[i-1]<=1.00001));
});
function vmSweep(ctx){
  runInNewContext("sweepHover({x:4,y:300},{x:1200,y:300},{left:0,top:0,right:1280,bottom:720,width:1280},x=>{samples.push(x);return x>=510;})",ctx);
}

test('same-level transitions retain the route; a new map locks out the finishing contact until release',()=>{
  const {ctx}=bind(),t=ctx.trail,a={},b={},c={};
  assert.ok(t.start(9,a,{x:20,y:25}));
  t.nextScene(b,true);
  assert.equal(t.current().scene,b);
  t.nextScene(c,false);
  assert.equal(t.current(),null);
  assert.equal(t.start(9,c,{x:50,y:50}),false);
  t.end(9);
  assert.equal(t.start(9,c,{x:50,y:50}),true);
});

test('safe start search stays near the source and honors actual hazard geometry',()=>{
  const {ctx}=bind();
  const p=ctx.trail.nearby([{x:45,y:650}],{width:1280,height:720},q=>q.x>=65&&q.y<650);
  assert.ok(p.x>=65&&p.y<650);
  assert.ok(Math.hypot(p.x-45,p.y-650)<40);
  assert.equal(ctx.trail.nearby([{x:45,y:650}],{width:1280,height:720},()=>false),null);
});
