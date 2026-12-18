import test from 'node:test';
import assert from 'node:assert/strict';
import {freight,racks,pilotPads,soundChannel,pilotCharts} from '../island/mission-machines.ts';
import {build} from 'esbuild';
import {terrainAt} from '../island/world-geo.mjs';
import {missionEpisode} from '../island/missions.ts';
const bundle=await build({entryPoints:[new URL('../island/session.ts',import.meta.url).pathname],bundle:true,format:'esm',platform:'node',write:false});
const {IslandSession}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
// Play the same fixed-step game as runtime.tsx. No warp, direct mission events, health cheats,
// fake boss result or edited save: buttons, directional input and checkpoint storage only.
function play(dock){
 let last=null;
 const store={initial:null,warning:'',write(mission,combat,notes){last={mission,combat,notes};return true;}};
 const s=new IslandSession(store),hz=120;
 const initial=()=>({dx:0,dy:0,sprint:true,interact:false,attack:false,pulse:false,roll:false,buggy:false});
 let n=0;const deaths=()=>s.combat.deaths;
 function tick(x=0,y=0,flags={}){
  const m=Math.hypot(x,y);s.step({...initial(),dx:m?x/m:0,dy:m?y/m:0,...flags},1/hz);n++;
  assert(n<hz*900,'runaway '+s.mission.stage);
 }
 function walk(x,y,tol=4){
  const before=s.mission.stage,from={...s.player},way=[],grid=16;
  if(!missionEpisode(s.mission)&&Math.hypot(x-from.x,y-from.y)>grid){
   const queue=[[0,0,null,0]],seen=new Set(['0,0']);
   let end;
   for(let i=0;i<queue.length;i++){
    const [gx,gy,prev]=queue[i],px=from.x+gx*grid,py=from.y+gy*grid;
    if(Math.hypot(x-px,y-py)<grid&&terrainAt((x+px)*.5,(y+py)*.5,s)!=='water'){end=queue[i];break;}
    for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
     const key=(a+gx)+','+(b+gy);
     if(seen.has(key)||terrainAt(px+a*grid,py+b*grid,s)==='water'||terrainAt(px+a*grid*.5,py+b*grid*.5,s)==='water')continue;
     queue.push([gx+a,gy+b,queue[i],0]);seen.add(key);
    }
   }assert(end,'no path '+before+' to '+x+','+y);
   for(let u=end;u?.[2];u=u[2])way.unshift([from.x+u[0]*grid,from.y+u[1]*grid]);
  }
  way.push([x,y]);for(const [i,[tx,ty]] of way.entries()){
   let stalled=0;while(Math.hypot(tx-s.player.x,ty-s.player.y)>(i===way.length-1?tol:1.75)){
    const prev={...s.player};tick(tx-prev.x,ty-prev.y);if(s.mission.stage!==before)return;
    stalled=Math.hypot(s.player.x-prev.x,s.player.y-prev.y)<.05?stalled+1:0;
    assert(stalled<50,'stuck: '+before+' at '+JSON.stringify(prev)+' -> '+tx+','+ty);
   }
  }
 }
 const hops={
  meet:[[900,3750],[1025,3550],[1210,3510]],
  reachLock:[[2240,3000],[2530,3000],[2640,2770]],
  photo:[[3080,2110],[3070,1840],[3360,1750]],
  tow:dock==='float_market'?[[4700,1340],[4880,1570],[4880,1840]]:[[4470,1310],[4540,1540],[4420,1740],[4630,2000],[4790,1925]],unload:[[5040,2070],[5040,2310]],
  wind:[[5420,2830],[5260,3090]],
 };
 const seen=new Set(),counts=new Map();
 for(let stages=0;stages<80;stages++){
  const m=s.mission,k=m.stage;seen.add(s.hud.chapter);counts.set(k,(counts.get(k)??0)+1);assert(counts.get(k)<=3,'loop in '+k);
  if(k==='free')break;
  if(hops[k])for(const [x,y] of hops[k])walk(x,y);
  const t=s.target;
  if(k==='raft'){
   for(let i=0;i<hz*90&&s.mission.stage===k;i++){
    const enemy=s.combat.enemies[0], e=enemy?.hp>0?enemy:null;
    const dy=s.target.y-m.raftY;const desired=Math.abs(dy)>4?Math.sign(dy)*27:0;
    const move=desired-(s.player.y-m.raftY), y=Math.abs(move)>1?Math.sign(move):0;
    const dx=e?Math.sign(e.x-s.player.x):0;
    tick(dx,y,{attack:i%48===0});
   }
  }else if(k==='balance'){
   // Opposite manifests for opposite runs; intentionally overload one rack before correcting it.
   const mail=dock==='float_market';for(const [i,side] of [[0,mail?0:1],[1,mail?0:1],[1,mail?1:0],[2,mail?1:0]]){
    const t=s.hud.extraTargets[i];walk(t.x,t.y);tick(0,0,{interact:true});assert.equal(m.carrying,i);
    walk(racks[side].x,racks[side].y);tick(0,0,{interact:true});
   }
   assert.equal(last.mission.first,mail?'mail':'bread');
  }else if(k==='pilot'){
   const steer=j=>{const p=s.hud.extraTargets[j];walk(p.x,p.y);tick(0,0,{interact:true});};
   steer(0);assert.equal(m.cell,0);assert.match(s.toast,/песок/);
   for(const j of (dock==='float_market'?'111111':'222110101011'))steer(+j);
   assert.equal(m.picked,true);assert.match(s.toast,dock==='float_market'?/Почтальон/:/хлебом/);
  }else if(k==='gateA'||k==='gateB'){walk(t.x,t.y);for(let i=0;i<hz*6&&s.mission.stage===k;i++)tick(0,0,{pulse:i%36===0,interact:i%48===0});}
  else if(k==='float'){for(let i=0;i<4&&s.mission.stage===k;i++){walk(s.target.x,s.target.y);for(let j=0;j<hz*.8;j++)tick();}}
  else if(k==='measure'){for(const i of [0,1,2,1,0,1]){const t=s.hud.extraTargets[i];walk(t.x,t.y);tick(0,0,{interact:true});}}
  else if(k==='prove'){for(let i=0;i<2;i++){walk(s.target.x,s.target.y);tick(0,0,{interact:true});}}
  else if(k==='switchyard'){walk(t.x,t.y);tick(0,0,{pulse:true});tick(0,0,{interact:true});}
  else if(k==='service'){for(let j=0;j<3&&s.mission.stage===k;j++){walk(s.target.x,s.target.y);for(let i=0;i<hz*2&&s.mission.stage===k&&s.mission.gate===j;i++)tick(0,0,{interact:i%12===0});}}
  else if(k==='sight'){const v=s.hud.extraTargets[1];walk(v.x,v.y);tick(0,0,{interact:true});}
  else if(k==='align'){walk(3555,1370);tick(0,0,{interact:true});}
  else if(k==='mount'){walk(5314,3342);tick(0,0,{interact:true});}
  else if(k==='boss'){
   for(let i=0;i<hz*180&&s.mission.stage===k;i++){
    const e=s.combat.enemies.find(a=>a.kind==='warden');if(!e){tick();continue;}
    const rx=e.x-s.player.x,ry=e.y-s.player.y,d=Math.hypot(rx,ry);
    // Circle to the side of the stripe once telegraphed; approach during recovery.
    let x=e.x,y=e.y,atk=false,pulse=false;
    if(e.phase==='wind'||e.phase==='strike'){
     const side=e.pattern==='ring'?e.gap:Math.atan2(e.vy,e.vx)+Math.PI/2;
     x=e.x+Math.cos(side)*23;y=e.y+Math.sin(side)*23;
     pulse=e.pattern==='ring'&&e.phase==='wind'&&i%42===0;
    }else if(e.phase==='open'){
     if(d<=26){x=s.player.x+(d?rx/d:.01)*.02;y=s.player.y+(d?ry/d:0)*.02;atk=!s.combat.action&&i%3===0;}
    }
    const tx=x-s.player.x,ty=y-s.player.y;
    if(e.phase==='open'&&d<=26){s.step({...initial(),dx:d?rx/d*.1:.1,dy:d?ry/d*.1:0,sprint:false,attack:atk},1/hz);n++;}
    else if(Math.hypot(tx,ty)>1)tick(tx,ty,{pulse});else tick(0,0,{pulse});
   }
  }else if(k==='choose'){const b=s.hud.extraTargets[dock==='float_market'?0:1];walk(b.x,b.y);tick(0,0,{interact:true});}
  else if(k==='barge'||k==='roofs'){
    for(let i=0;i<4&&s.mission.stage===k;i++){walk(s.target.x,s.target.y);for(let j=0;j<hz*1.6&&s.mission.stage===k;j++)tick(0,0,{interact:j%12===0});}
  }else if(k==='ramp'||k==='tow'||k==='unload'){walk(t.x,t.y);for(let i=0;i<hz*(k==='ramp'?4:1);i++)tick();tick(0,0,{interact:true});}
  else {walk(t.x,t.y);if(s.mission.stage===k)tick(0,0,{interact:true});}
  assert.notEqual(s.mission.stage,k,'unresolved '+k+' at '+JSON.stringify(s.player)+' hp='+s.cv.hp+' enemy='+JSON.stringify(s.combat.enemies[0]));
 }
 assert.equal(s.mission.stage,'free');assert.equal(s.mission.branch,dock);assert.equal(s.mission.route,dock==='float_market'?'coast':'ridge');assert.equal(seen.size,7);assert.equal(last.mission.branch,dock);
 assert.equal(last.mission.first,dock==='float_market'?'mail':'bread');
 const restored=new IslandSession({...store,initial:last});assert(restored.hud.done);assert.equal(restored.hud.branch,dock);
 tick(0,0,{interact:true});for(let i=0;i<hz*10;i++)tick();assert(s.mission.ferryHome);assert(Math.hypot(s.player.x-760,s.player.y-3850)<5);
 return {simulationSeconds:Math.round(n/hz),deaths:deaths()};
}
for(const dock of ['float_market','salt_steps'])test('IslandSession buttons only: whole island, real keeper, save and ferry / '+dock,t=>{
 t.diagnostic(JSON.stringify(play(dock)));
});
