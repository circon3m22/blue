import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
const src=await readFile(new URL('../games/irbis-game/game.js',import.meta.url),'utf8');
const matching=src.slice(src.indexOf('  function matching('),src.indexOf('  function sweepHover('));
const probe=src.slice(src.indexOf('  function routeProbe('),src.indexOf('  function startRoute('));
function fixture(){
 const actions=[],map=new Map();let queries=0,worldCalls=0,run=null,protectedCursor=false;
 const stage={contains:n=>n.inStage};
 const ctx={seq:10,scene:{stage,items:map},lastHover:null,protectedCursor:false,
  document:{elementsFromPoint(){queries++;return ctx.stack}},stack:[],trail:{current:()=>run},ctrlActive:()=>ctx.protectedCursor,
  worldPoint:(x,y)=>{worldCalls++;return {x,y}},advanceLink:link=>Boolean(link?.dest>10),
  goalLink:(item,kind='click')=>Boolean(item?.goal&&item[kind]?.dest>10),
  act:(link,item,fromHover)=>{actions.push(['act',item.id,fromHover]);return true},
  finish:(item,fromHover=false)=>{actions.push(['finish',item.id,fromHover]);return true}};
 const node=(item,parent=null,{stage:inStage=true,svg=false,root=false}={})=>{
  const shape={dataset:{shape:item.id},parentElement:parent,closest(k){return k==='.shape'?this:null}};map.set(item.id,{item});
  const hit={localName:svg?'svg':'path',inStage,closest(k){return k==='.shape'?shape:k==='.hotspot'?this:null}};
  const target=root?hit:{closest:k=>k==='.hotspot'?hit:null};return {shape,hit,target};
 };
 runInNewContext(matching+'\n'+probe+'\nthis.matching=matching;this.routeProbe=routeProbe;this.checkHover=checkHover;',ctx);
 const start=(id='touch',moved=false)=>{run={id,moved,origin:{x:0,y:0},point:{x:0,y:0}};};
 return {ctx,node,actions,start,counts:()=>[queries,worldCalls],run:()=>run};
}
test('one ordered browser stack keeps exact separate hover and click precedence',()=>{
 const f=fixture(),{ctx,node}=f;
 const wall=node({id:'wall',hover:{dest:9}}),crystal=node({id:'crystal',click:{dest:11},goal:true}),cover=node({id:'cover',coversHover:true}),both=node({id:'both',hover:{dest:9},click:{dest:11},goal:true}),trigger=node({id:'switch',trigger:true});
 function check(stack,hover,click){ctx.stack=stack;const before=f.counts()[0];const shared=ctx.document.elementsFromPoint(10,20);assert.equal(ctx.matching(10,20,'hover',shared)?.id,hover);assert.equal(ctx.matching(10,20,'click',shared)?.id,click);assert.equal(f.counts()[0],before+1);}
 check([wall.target,crystal.target],'wall',undefined);
 check([crystal.target,wall.target],undefined,'crystal');
 check([both.target], 'both','both');
 check([cover.target,wall.target],undefined,undefined);
 check([trigger.target,wall.target],undefined,'switch');
 const parent=node({id:'parent',hover:{dest:9}}),child=node({id:'child',coversHover:true},parent.shape);
 check([child.target],'parent',undefined); // child block does not discard ancestor action
 const outside=node({id:'outside',click:{dest:11},goal:true},null,{stage:false});
 const emptySvg=node({id:'empty',hover:{dest:9}},null,{svg:true,root:true});
 check([outside.target,emptySvg.target,crystal.target],undefined,'crystal');
});
test('every route sample uses one hit-stack; origin transforms stop only after genuine travelled distance',()=>{
 const f=fixture(),{ctx,node}=f;const floor=node({id:'floor',coversHover:true});ctx.stack=[floor.target];
 assert.equal(ctx.routeProbe(2,0,true),false);assert.deepEqual(f.counts(),[0,0]);
 f.start();for(const x of [1,5,20,28])assert.equal(ctx.routeProbe(x,0,true),false);
 assert.equal(f.run().moved,false);assert.deepEqual(f.counts(),[4,4]);
 ctx.routeProbe(29,0,true);assert.equal(f.run().moved,true);assert.deepEqual(f.counts(),[5,5]);
 for(const x of [30,31,50,100])ctx.routeProbe(x,0,true);assert.deepEqual(f.counts(),[9,5]);
});
test('real wall still defeats a route ahead of a crystal; same-shape trap retains the established crystal rule',()=>{
 const f=fixture(),{ctx,node}=f;const wall=node({id:'wall',hover:{dest:9}}),crystal=node({id:'crystal',click:{dest:11},goal:true}),same=node({id:'same',click:{dest:11},hover:{dest:9},goal:true});
 f.start('touch',true);ctx.stack=[wall.target,crystal.target];assert.equal(ctx.routeProbe(100,0,true),true);assert.deepEqual(f.actions,[['act','wall',true]]);assert.deepEqual(f.counts(),[1,0]);
 ctx.lastHover=null;ctx.stack=[same.target];assert.equal(ctx.routeProbe(101,0,true),true);assert.deepEqual(f.actions.at(-1),['finish','same',false]);
 f.start('mouse',true);ctx.stack=[crystal.target];assert.equal(ctx.routeProbe(102,0,true),false);assert.notDeepEqual(f.run().point,{x:102,y:0});
 f.start('touch',false);ctx.stack=[crystal.target];assert.equal(ctx.routeProbe(2,0,true),false);assert.equal(f.run().moved,false);
});
test('sweep resolution and ordinary coalesced native motion remain unchanged',()=>{
 const sweep=src.slice(src.indexOf('  function sweepHover('),src.indexOf('  function routeBoard('));
 assert.match(sweep,/stepSize=Math\.min\(1,box\.width\/width\)/);
 assert.match(src,/sweepHover\(prev,next,box,\(x,y\)=>routeProbe\(x,y,true\)\)/);
 assert.match(src,/event\.getCoalescedEvents\?\.\(\)/);
});
