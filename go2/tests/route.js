// Accelerated integration test. Positions are staged, strikes use the native combat step.
(async ()=>{
 const {keep:k,C}=qa
 const assert=(test,s)=>{if(!test)throw new Error(k.roomId+' '+s+' '+citadel.innerText)}
 assert(k.roomId==='out'&&!k.data.end&&document.getElementById('goatBoot').dataset.state==='ready','expected playable castle gate')
 const move=(x,z)=>{const a=k.origin;C.p.set(x+a.x,a.y,z+a.z);k.collide(C.p);C.p.y=k.floor(C.p.x,C.p.z)??a.y}
 const run=(n=1)=>{for(let i=0;i<n;i++)k.tick(C.p,.06,true)}
 const click=()=>{run();assert(!keepAct.hidden,'no action');keepAct.click();run(7)}
 const talk=()=>{let n=0;while(!document.querySelector('#citadel section').hidden&&++n<15)document.querySelector('#citadel section button').click();run(2)}
 const phases=new Set(),visited=new Set(),barrels=new Set()
 let elapsed=30
 // Flood-fill the walkable portion at half-metre resolution using the game's
 // collision solver. Every reachable exit must have space for interaction.
 function checkPaths(room){
   if(room.id==='out')return
   const a=k.origin,p=a.clone(),front=[[0,12]],seen=new Set(),walkable=[]
   for(let j=0;j<front.length;j++){
     const [x,z]=front[j],key=x+' '+z
     if(seen.has(key))continue
     seen.add(key)
     p.set(a.x+x/2,a.y,a.z+z/2)
     k.collide(p)
     if(Math.abs(p.x-a.x-x/2)+Math.abs(p.z-a.z-z/2)>.001)continue
     walkable.push([x/2,z/2])
     front.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
   }
   for(const d of k.doors)assert(walkable.some(([x,z])=>Math.hypot(x-d.x,z-d.z)<(d.stairs?1:1.75)),'no path to '+d.to)
   for(const o of k.items)assert(walkable.some(([x,z])=>Math.hypot(x+a.x-o.p.x,z+a.z-o.p.z)<1.9),'no path to '+o.id)
 }
 async function waitFilm(){
   if(document.body.classList.contains('landing')){
     assert(!document.querySelector('#landfall button'),'cutscene must not expose any skip action')
   }
   for(let i=0;i<5400&&document.body.classList.contains('landing');i++)
     await new Promise(resolve=>requestAnimationFrame(resolve))
   assert(!document.body.classList.contains('landing'),'cutscene did not return control')
   run(2)
 }
 async function clear(){
   const room=k.R
   checkPaths(room);visited.add(room.id)
   const cue=k.signal()
   if(cue)assert([...cue.hints,...cue.route].every(p=>p.toArray().every(Number.isFinite)),'invalid trail')
   const chest=o=>['chest','key','food','relic'].includes(o.kind)
   const visible=k.items.filter(o=>o.group.visible&&!k.data.used[o.id])
   if(!k.data.flags[room.id+'!']){
     const sealed=visible.find(chest)
     if(sealed)assert(cue.sealedChest===sealed&&!cue.items.includes(sealed),'locked chest lost its sight surface')
   }
   for(const barrel of visible.filter(o=>o.kind==='barrel'))assert(cue.items.includes(barrel),'no surface for barrel')
   talk();run(9)
   let cnt=0
   C.attack('equip',2)
   const frame=()=>{
     const live=k.targets.filter(g=>g.keep&&g.hp),g=live[0]
     if(!g)return
     if(g.role==='K')phases.add(k.phase)
     assert(g.p.toArray().every(Number.isFinite),'enemy NaN')
     const dummy=room.id==='out'&&!k.data.attempts
     if(!dummy){
       let angle=cnt*.123
       C.p.copy(g.p);C.p.z+=1.02*Math.cos(angle);C.p.x+=1.02*Math.sin(angle);k.collide(C.p)
       C.p.y=k.floor(C.p.x,C.p.z)??53
     }
     C.dog.rotation.y=Math.atan2(g.p.x-C.p.x,g.p.z-C.p.z)
     k.tick(C.p,.06,true)
     elapsed+=.06
     C.combatStep(.06,elapsed,qa.w.camera,{fire:!dummy,cursor:{manual:false,x:0,y:0},touch:true})
     if(C.depart().kit.hp===1&&!dummy)useMed.click()
   }
   while(k.targets.some(g=>g.keep&&g.hp)&&cnt++<2500)frame()
   run(2)
   if(!k.data.flags[room.id+'!'])console.log(room.id,JSON.stringify(k.targets.map(g=>[g.role,g.hp,g.p])),JSON.stringify(C.p))
   assert(k.data.flags[room.id+'!'],'not cleared')
   if(room.id==='r5'){talk();return}
   talk()
   for(const o of [...k.items]){
     if(k.data.used[o.id]||o.kind==='barrel'||o.caskLoot)continue
     assert(k.signal().items.includes(o),'unmarked usable '+o.kind)
     move(o.p.x-k.origin.x,o.p.z-k.origin.z+1);click()
     if(o.kind==='lever'&&['g0','g7','r0','r3'].includes(k.roomId)){
       const seq={g0:[0,0],g7:[1],r0:[0,1,1,0],r3:[1,0,1,0,0]}
       for(const n of seq[k.roomId])document.querySelectorAll('#citadel section button')[n].click()
     }
     if(o.kind==='free'){
       const seq=k.roomId==='b4'?[0]:[1,0,1]
       for(const n of seq)document.querySelectorAll('#citadel section button')[n].click()
       await waitFilm()
     }
     if(o.kind.startsWith('p')){
       for(const n of o.kind.slice(1))document.querySelectorAll('#citadel section button')[+n-1].click()
     }
     talk();assert(k.data.used[o.id],o.id+' not used');assert(!k.signal()?.items.includes(o)&&k.signal()?.sealedChest!==o,'used prop highlighted')
   }
   // A cask is not an E-button action. Its original hit sphere must be
   // defeated by the same club used for the guards and the drop must be
   // picked up by proximity after its animation, exactly once.
   for(const cask of k.items.filter(o=>o.kind==='barrel'||o.caskLoot)){
     if(k.data.used[cask.id])continue
     const ammo=Arsenal.qty('ammo')
     if(cask.kind==='barrel'){
       assert(!k.data.flags[cask.id]&&cask.hp===1,'new cask already destroyed '+cask.id)
       assert(k.signal().items.includes(cask),'unmarked breakable cask '+cask.id)
       move(cask.p.x-k.origin.x,cask.p.z-k.origin.z+1.05);run(1)
       assert(keepAct.hidden||keepAct.textContent!=='','cask wrongly exposes blank action')
       C.attack('equip',2)
       let n=0
       while(cask.hp&&n++<100){
         C.dog.rotation.y=Math.atan2(cask.p.x-C.p.x,cask.p.z-C.p.z)
         k.tick(C.p,.06,true);elapsed+=.06
         C.combatStep(.06,elapsed,qa.w.camera,{fire:true,cursor:{manual:false,x:0,y:0},touch:true})
       }
       assert(!cask.hp&&!cask.group.visible&&k.data.flags[cask.id],'club did not break cask '+cask.id)
     }
     if(!k.data.used[cask.id]){
       const drop=k.items.find(o=>o.id===cask.id&&o.caskLoot)
       assert(drop&&drop.group.visible,'missing cask drop '+cask.id)
       move(drop.p.x-k.origin.x,drop.p.z-k.origin.z);run(15)
       assert(k.data.used[cask.id]&&!drop.group.visible,'cask drop not collected '+cask.id)
       run(15)
     }
     assert(Arsenal.qty('ammo')===ammo+6,'cask grants wrong or duplicate ammo '+cask.id)
     assert(k.signal().items.every(o=>o.id!==cask.id),'consumed cask still highlighted '+cask.id)
     barrels.add(cask.id)
   }
 }
 // Advance only sight time, keeping combat paused during the recharge test.
 const eye=document.querySelector('#eagle button')
 const now=performance.now.bind(performance)
 let ms=now()
 function advanceEye(seconds){
   for(let j=0;j<seconds*10;j++){
     ms+=100
     EagleSight.draw(qa.w.camera,C.p,k.signal())
   }
 }
 try{
   performance.now=()=>ms
   advanceEye(1)
   assert(!EagleSight.active,'sight starts enabled')
   eye.click();advanceEye(14)
   assert(EagleSight.active,'short charge')
   advanceEye(2);eye.click()
   assert(!EagleSight.active,'overdraw')
   advanceEye(20);eye.click()
   assert(!EagleSight.active,'early recharge')
   advanceEye(5);eye.click()
   assert(EagleSight.active,'cannot restart')
 }finally{delete performance.now}
 const patrol=k.targets.filter(g=>g.keep)
 assert(patrol.length===3&&patrol.every(g=>g.root.visible),'missing sentries')
 const hp=--patrol[0].hp
 move(0,27)
 const away=C.p.clone();away.z+=80
 k.tick(away,.06,true)
 assert(patrol.every(g=>g.root.visible&&g.root.parent),'despawn on retreat')
 k.tick(C.p,.06,true)
 assert(k.targets.includes(patrol[0])&&patrol[0].hp===hp,'reset on retreat')
 run(2);assert(k.data.started&&!k.frozen,'gate should start without modal dialogue');await clear()
 move(-15,25);click();await waitFilm();assert(k.roomId==='b8','drain');await clear()
 let routes='b9 b10 b11 b10 b9 b5 b1 b0 b1 b2 b6 b5 b4 b5 b6 b7 b3 c3 c2 c1 c0 c4 c5 c6 c7 c11 c10 c9 c8 l8 l9 l5 l6 l7 l11 l10 l9 l5 l1 l0 l4 l0 l1 l2 l3 g3 g7 g11 g10 g6 g2 g1 g0 g4 g5 g9 g8 r8 r4 r0 r4 r8 r9 r10 r11 r7 r3 r7 r11 r10 r9 r5'
 for(const id of routes.split(' ')){
   const d=k.doors.find(d=>d.to===id)
   assert(d,'no door to '+id)
   if(!visited.has(id))console.log('castle: visiting '+id)
   move(d.x+d.dx*.76,d.z+d.dz*.76);run(8)
   assert(k.roomId===id,'expected '+id)
   if(id==='l9'&&!visited.has(id)){const data=JSON.parse(JSON.stringify(k.data));k.restore('l9',data,C.p);run();k.map();assert(document.querySelector('.keepGrid').children.length>=2,'map');[...document.querySelectorAll('#citadel section button')].find(e=>e.textContent==='Вернуться').click()}
   if(visited.has(id))assert(!k.targets.some(g=>g.hp&&g.keep),'respawn')
   await clear()
 }
 const expectedCasks=Object.values(keepPlan().rooms).filter(r=>r.id!=='r5'&&r.style!=='roof').map(r=>r.id+'-cask')
 // A multi-target club swing against a nearby guard can already break a cask
 // and the subsequent fight movement can collect it before the explicit cask
 // subtest. Every authored cask must have BOTH a destroyed and pickup record.
 const opportunistic=expectedCasks.filter(id=>!barrels.has(id))
 const missing=expectedCasks.filter(id=>!k.data.flags[id]||!k.data.used[id])
 assert(!missing.length&&[...barrels].every(id=>expectedCasks.includes(id)),'missing cask or pickup '+missing.join(','))
 assert(barrels.size>0,'no isolated cask pickup award verified')
 console.log('castle: verified all '+expectedCasks.length+' casks; combat incidental: '+opportunistic.join(','))
 assert(visited.size===58&&phases.size===3&&k.data.end&&k.roomId==='out','final')
 return {defeated:Object.keys(k.data.dead).length,revives:k.data.attempts,locations:visited.size,phases:[...phases],loot:Object.keys(k.data.loot),barrels:[...barrels],opportunisticCasks:opportunistic,exit:k.roomId}
})
