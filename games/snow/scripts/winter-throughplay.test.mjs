import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles}=await build({stdin:{contents:`
export {SnowEngine} from './src/snow-engine';
export {keeperTrails,keeperEnd,keeperY} from './src/snow-keeper-trail';
export {canStand,HUT,SKIS,WIND,LOGBOOK,CABIN_FURNITURE} from './src/snow-map';
export {routePoint,routeAt,LOG,forestSnow} from './src/snow-route';
export {SKI_START,skiApproachY} from './src/snow-ski-course';
export {defaultNeighborhoodProgress as seed} from './go/app/neighborhood-progress';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,platform:'node',format:'esm',write:false});
const {SnowEngine,seed,keeperTrails,keeperEnd,keeperY,canStand,forestSnow,routePoint,routeAt,LOG,HUT,SKIS,WIND,LOGBOOK,CABIN_FURNITURE,SKI_START,skiApproachY}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const events={progress(){},change(){},run(){},home(){},sound(){}};
test('Snowshoe tracks clear the existing trunks and offer a measurable shortcut through powder',()=>{
  for(const trail of keeperTrails){
    let pack=0,powder=0;
    for(let x=trail.x+70;x<keeperEnd(trail)-70;x+=8){
      const y=keeperY(trail,x);
      assert.ok(canStand(x,y,13),`blocked old track at ${x},${y}`);
      pack+=forestSnow(x,y);powder+=(forestSnow(x,y-58)+forestSnow(x,y+58))*.5;
    }
    assert.ok(pack<powder*.50,`${pack} vs ${powder}`);
  }
});
// Walk to a visible object by tapping the same directions a player uses.
// This small grid navigator handles furniture and trunks; it never alters
// player position, scene, hit points or progress.
function walkTo(e,target){
  const grid=16,bounds=70,seen=new Map(),open=[];
  const base={x:e.player.x,y:e.player.y},dist=(x,y)=>Math.hypot(x-target.x,y-target.y);
  const put=(i,j,c,p)=>{
    if(Math.abs(i)>bounds||Math.abs(j)>bounds)return;
    const k=i+','+j,x=base.x+i*grid,y=base.y+j*grid;
    if((seen.get(k)??Infinity)<=c||!e.canStand(x,y,18))return;
    if(p&&!e.canStand((x+p.x)*.5,(y+p.y)*.5,18))return;
    seen.set(k,c);open.push({i,j,x,y,c,p,s:c+dist(x,y)});
  };
  put(0,0,0,null);
  while(open.length){
    open.sort((a,b)=>b.s-a.s);let n=open.pop();
    if(dist(n.x,n.y)<23){const path=[];while(n.p){path.unshift(n);n=n.p;}return path;}
    if(seen.get(n.i+','+n.j)<n.c)continue;
    for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]])put(n.i+a,n.j+b,n.c+grid*Math.hypot(a,b),n);
  }
  throw Error('no footpath to '+JSON.stringify(target));
}
test('Fresh winter campaign reaches the far bank on controls alone, including cabin work, ski approach and river',()=>{
  const e=new SnowEngine(seed(),events,true,31092),seen=[],stages=[],hints=new Set();let waypoints=[],last='',riverX=0;
  e.takeControl();
  const aim=(tx,ty)=>{const dx=tx-e.player.x,dy=ty-e.player.y,n=Math.max(1,Math.hypot(dx,dy));e.setInput(dx/n,dy/n);};
  for(let f=0;f<45000&&e.chapter!=='crossed';f++){
    const {x,y}=e.player,view=e.view();
    if(view.hint)hints.add(view.hint);
    if(stages.at(-1)!==e.stage)stages.push(e.stage);
    const section=e.stage==='free'?e.chapter:'forest';
    if(last!==section){last=section;seen.push(last);waypoints=[];if(last==='river')riverX=x;}
    if(e.talking){e.closeDialogue();continue;}
    if(e.cinematic||view.working){e.advance(1/60);continue;}
    if(section==='forest'){
      const d=routeAt(x,y).along;
      const trail=keeperTrails.find(t=>x>=t.x-30&&x<keeperEnd(t));
      const p=trialTarget(trail,x,e.stage==='drift'||e.stage==='whiteout')??routePoint(d+39);
      aim(p.x,p.y);
      if(x>1272&&x<1300&&y>1600&&e.jumpReady)e.beginAction('jump');
      if(y>983&&y<1034&&Math.abs(x-2640)<85&&!e.dodgeTime)e.dodge();
      if(e.stage==='gorge'&&y>LOG.y&&y<LOG.y+62&&e.jumpReady)e.beginAction('jump');
      e.beginAction('run');
    }else if(view.interaction){e.interact();}
    else if(['journal','wind','record','sleep','clean','equip'].includes(section)){
      const target=section==='journal'||section==='record'?{x:LOGBOOK.x-22,y:LOGBOOK.y+32}:
        section==='wind'?{x:WIND.x+36,y:WIND.y+27}:section==='sleep'?{x:CABIN_FURNITURE[0].x+49,y:CABIN_FURNITURE[0].y+17}:{x:SKIS.x+12,y:SKIS.y+36};
      if(!waypoints.length)waypoints=walkTo(e,target);
      while(waypoints.length>1&&Math.hypot(waypoints[0].x-x,waypoints[0].y-y)<11)waypoints.shift();
      const p=waypoints[0]??target;aim(p.x,p.y);e.beginAction('run');
    }else if(e.skiRun?.spill){aim(e.skiRun.spill.x,e.skiRun.spill.y);}
    else if(section==='approach'){
      aim(x+75,skiApproachY(x+75));if(e.runReady)e.beginAction('run');
    }else if(section==='descent'){
      const offset=SKI_START.x-x-e.skiRun.vx*.6;e.setInput(Math.max(-.55,Math.min(.55,offset/160)),.32);
    }else if(section==='river'||section==='crossing'){
      e.setInput(Math.max(-.55,Math.min(.55,(riverX-x)/135)),1);
      if(e.jumpReady&&f%23===0)e.beginAction('jump');
    }
    e.advance(1/60);
  }
  assert.equal(e.chapter,'crossed','stalled at '+last+' '+JSON.stringify(e.player)+'; visited '+seen.join('/'));
  assert.ok(e.riverRun.finished&&e.player.hp>0);
  assert.deepEqual(stages,['drift','gorge','whiteout','shelter','arrival','free']);
  for(const h of ['run','jump','roll','tracks','bend','log','tracksAgain','door'])assert.ok(hints.has(h),h);
  assert.deepEqual(seen,['forest','journal','wind','record','sleep','sleeping','waking','clean','equip','approach','descent','river','crossing']);
});
function trialTarget(trail,x,allowed){
  if(!trail||!allowed)return null;
  const nx=Math.min(keeperEnd(trail),x+34);return{x:nx,y:keeperY(trail,nx)};
}
