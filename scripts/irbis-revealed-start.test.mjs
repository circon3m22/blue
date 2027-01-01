import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const dir=new URL('../games/irbis-game/',import.meta.url);
const src=await readFile(new URL('game.js',dir),'utf8');
const course=await readFile(new URL('touch-course.js',dir),'utf8');
const refresh=src.slice(src.indexOf('  function safeWorld('),src.indexOf('  function mountStart('));
const trigger=src.slice(src.indexOf('  function trigger('),src.indexOf('  function matching('));

function fixture({goalBounds=[290,290,310,310],wallBounds=null,anchor={x:300,y:300},extent={width:1280,height:720}}={}){
  const goal={id:'goal',goal:true,click:{dest:2}},wall={id:'wall',hover:{dest:'previous'}};
  const frame={item:goal,last:{visible:false},tracks:[]};
  const scene={marker:{},start:{...anchor},stage:{getScreenCTM:()=>({})},
    started:0,triggered:new Map(),items:new Map([['goal',frame]]),data:{interactive:{
      reveal:[{id:'goal',type:'set',attr:'style.visibility',to:'visible',start:0,duration:1}],
      ordinary:[{id:'goal',type:'animRot',attr:'r',start:0,duration:20}]
    }}};
  let queries=0,active=false,ctrl=false;
  const contains=(box,x,y)=>box&&x>=box[0]&&y>=box[1]&&x<=box[2]&&y<=box[3];
  class DOMPoint {constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}
  const ctx={window:{},scene,...extent,DOMPoint,performance:{now:()=>1000},
    routeBoard:()=>true,ctrlActive:()=>ctrl,rotatedAway:false,schedule:()=>{},
    document:{elementsFromPoint(x,y){queries++;return [{x,y}];}},
    matching(x,y,kind){return kind==='hover'&&contains(wallBounds,x,y)?wall:
      kind==='click'&&frame.last.visible&&contains(goalBounds,x,y)?goal:null;},
    goalLink:(item,kind='click')=>Boolean(item?.goal&&item[kind]),
  };
  runInNewContext(course,ctx);
  const trail=ctx.window.createIrbisTouchCourse();ctx.trail={...trail,current:()=>active?{}:null};
  runInNewContext(refresh+trigger+'\nthis.refresh=refreshRevealedStart;this.trigger=trigger;',ctx);
  return {ctx,scene,goal,frame,queries:()=>queries,setActive:v=>active=v,setCtrl:v=>ctrl=v,
    reveal(){ctx.trigger('reveal');frame.last.visible=true;ctx.refresh(scene);}};
}
test('only an authored hidden goal reveal moves an overlapping idle anchor once',()=>{
  const f=fixture(),{ctx,scene,frame}=f,old={...scene.start};
  ctx.trigger('ordinary');assert.equal(scene.revealedStartTargets,undefined);
  ctx.trigger('reveal');ctx.refresh(scene);assert.deepEqual(scene.start,old);assert.equal(f.queries(),0);
  frame.last.visible=true;ctx.refresh(scene);
  assert.notDeepEqual(scene.start,old);assert.ok(Math.hypot(scene.start.x-old.x,scene.start.y-old.y)<=124);
  const checked=f.queries(),next={...scene.start};
  for(let i=0;i<20;i++)ctx.refresh(scene);
  assert.equal(f.queries(),checked);assert.deepEqual({...scene.start},next);
  assert.equal(scene.revealedStartTargets.size,0);
});
test('nonoverlapping target and ordinary moving hazard keep the exact authored anchor',()=>{
  const f=fixture({goalBounds:[500,500,520,520],wallBounds:[305,305,320,320]});
  const old={...f.scene.start};f.reveal();assert.deepEqual(f.scene.start,old);
});
test('active route, rotation, and Ctrl scope never relocate the marker; reconcile only after ordinary idle',()=>{
  for(const kind of ['active','rotated','ctrl']){
    const f=fixture(),{ctx,scene,frame}=f,old={...scene.start};
    if(kind==='active')f.setActive(true);if(kind==='ctrl')f.setCtrl(true);if(kind==='rotated')ctx.rotatedAway=true;
    ctx.trigger('reveal');frame.last.visible=true;ctx.refresh(scene);
    assert.deepEqual(scene.start,old);assert.equal(f.queries(),0);assert.equal(scene.revealedStartTargets.size,1);
    f.setActive(false);f.setCtrl(false);ctx.rotatedAway=false;ctx.refresh(scene);
    assert.notDeepEqual(scene.start,old);assert.equal(scene.revealedStartTargets.size,0);
  }
});
test('no safe disk in the same pocket is a bounded fail-closed search, not a jump or repeated scan',()=>{
  // The original anchor is in a revealed target, surrounded by an unsafe
  // region. A distant open point must not act as a teleport across danger.
  const f=fixture({wallBounds:[170,170,430,430]}),old={...f.scene.start};
  f.reveal();assert.deepEqual(f.scene.start,old);assert.equal(f.scene.revealedStartTargets.size,0);
  const checked=f.queries();for(let i=0;i<100;i++)f.ctx.refresh(f.scene);
  assert.equal(f.queries(),checked);assert.ok(checked<40000);
});
test('a safe disk on the far side of a wall is not a valid new start',()=>{
  const f=fixture({anchor:{x:40,y:300},goalBounds:[0,0,89,720],wallBounds:[90,0,100,720]});
  const old={...f.scene.start};
  f.reveal();
  assert.deepEqual(f.scene.start,old); // open space exists beyond x100, but the original pocket has no legal disk
  assert.equal(f.scene.revealedStartTargets.size,0);
});
test('revealed goals on all affected authored boards have the original destinations and source anchor priorities',async()=>{
  const dataCtx={window:{}};
  for(const path of ['slides.js','level-11.js','lite.js','hard.js','touch-course.js'])
    runInNewContext(await readFile(new URL(path,dir),'utf8'),dataCtx);
  const setup=src.slice(src.indexOf('  const editions='),src.indexOf('  const profile='));
  const boardLevel=src.slice(src.indexOf('  function boardLevel('),src.indexOf('  function recordTransition('));
  const goalLink=src.slice(src.indexOf('  function advanceLink('),src.indexOf('  function safeWorld('));
  runInNewContext(setup+boardLevel+goalLink+`
    let seq=0;const trail=window.createIrbisTouchCourse();
    window.revealedBoards=()=>Object.keys(courses).flatMap(name=>{
      mode=name;slides=editions[name].slides;
      const anchors=trail.sourceMap(slides,finales[name].credits,boardLevel,courses[name].entrances,{width,height});
      return slides.flatMap((slide,i)=>{seq=i+1;if(!slide.hasHover||!boardLevel(seq))return [];
        const map=new Map(layers(slide.shapes).map(item=>[item.id,item]));
        return Object.entries(slide.interactive||{}).flatMap(([trigger,group])=>group.filter(e=>{
          const item=map.get(e.id);return e.type==='set'&&e.attr==='style.visibility'&&e.to==='visible'&&item?.hidden&&(goalLink(item)||goalLink(item,'hover'));
        }).map(e=>({mode:name,board:seq,ordinal:boardLevel(seq),trigger,goal:e.id,to:map.get(e.id).click.dest,
          anchors:anchors.get(seq).map(p=>[Math.round(p.x),Math.round(p.y),p.priority])})))});});`,dataCtx);
  const result=JSON.parse(JSON.stringify(dataCtx.window.revealedBoards()));
  const actual=result.map(x=>[x.mode,x.board,x.ordinal,x.trigger,x.goal,x.to,x.anchors[0]]);
  assert.deepEqual(actual,[
    ['base',19,6,'27','15',22,[79,676,0]],
    ['base',40,13,'25','63',42,[46,676,0]],
    ['hard',15,6,'27','15',17,[1235,623,1]],
    ['hard',30,13,'25','63',32,[1203,645,1]],
    ['lite',14,6,'27','15',16,[79,676,0]],
    ['lite',28,13,'25','63',29,[46,676,0]]
  ]);
  assert.match(src,/previousLevel===nextLevel && data.hasHover/); // no active-route handoff from the previous ordinal
  assert.match(src,/if\(p&&start&&Math\.hypot\(p\.x-start\.x,p\.y-start\.y\)>28\)run\.moved=true/);
});
