// Run the real game controller at its fixed step, with only the browser shell
// stubbed out. Rendering is checked separately in a clean local browser.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'../games/ottisk');
const selected=Number(process.argv[2])||0;
const verify=(code,context)=>vm.runInContext(code,context);
function load(level){

  const element=()=>({textContent:'',open:false,width:0,height:0,addEventListener(){},setAttribute(){},getContext(){return {};},focus(){},close(){this.open=false;},showModal(){this.open=true;}});
  const elements=new Map(),document={hidden:false,querySelector(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},createElement:element,addEventListener(){}};
  const context=vm.createContext({console,document,OTTISK_LEVEL:level,innerWidth:1440,innerHeight:900,devicePixelRatio:1,matchMedia:()=>({matches:false}),window:{addEventListener(){}},requestAnimationFrame(){},GameSound:class{silence(){}play(){}activate(){}rolling(){}}});
  const source=['levels.js','terrain.js','physics.js','mechanisms.js','later-levels.js','final-levels.js','epilogue.js','tutorial.js','impressions.js','game.js'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
  vm.runInContext(source.replace(/boot\(\);\s*$/,'reset();size();'),context);
  return context;
}
const shared=`
  started=true;pointer=null;
  const check=(condition,message)=>{if(!condition){console.log({ink:drop.ink,spool:spool&&{x:spool.x,y:spool.y,position:spool.position,length:spool.rail.length},pools:inkPools.map(p=>({x:p.x,y:p.y,amount:p.amount})),gateOpening,links:mechanisms?.links,cupLoads});throw Error(message+' at '+drop.x.toFixed(1)+','+drop.y.toFixed(1)+' / '+tutorial.stage);}console.log('PASS: '+message);};
  const run=(n,x=drop.x,y=drop.y)=>{pointer=null;target={x,y};for(let i=0;i<n&&flowTime===null;i++)update();};
  const go=(x,y,n=2400)=>{pointer=null;target={x,y};for(let i=0;i<n&&flowTime===null&&Math.hypot(drop.x-x,drop.y-y)>6;i++)update();if(flowTime===null&&Math.hypot(drop.x-x,drop.y-y)>15)throw Error('Route '+x+','+y+' blocked at '+drop.x.toFixed(1)+','+drop.y.toFixed(1));};
  const push=object=>{for(let i=0;i<6000&&!object.seated;i++){const p=object.rail.point(object.position);target={x:object.x+p.tx*110,y:object.y+p.ty*110};update();}check(object.seated,'curved '+(object===spool?'light spool':'heavy weight')+' seats');};
  const curve=points=>heightMap.curveSegments(points,1,1,24,-1).filter((_,i)=>i%3===2).map(p=>[p.x+p.dx,p.y+p.dy]);

  const branch=()=>{for(const pt of curve(engraving.branch))go(...pt);go(...engraving.branch[3]);};
  const back=()=>{for(const pt of curve(engraving.branch).reverse())go(...pt);go(...engraving.branch[0]);};
  const dash=(x,y)=>{pointer=null;target={x,y};surge=true;for(let i=0;i<80;i++)update();};
  const catchStamp=()=>{pointer=null;const index=impressions.index;for(let i=0;i<500&&impressions.index===index;i++){const p=impressions.current;if(!p)break;target={x:p.x,y:p.y};update();}};
  const finish=()=>{check(flowTime!==null,'continuous exit starts');for(let i=0;i<200&&!solved;i++)advanceFlow(1/120);check(solved&&completion.open,'exit completes without hanging');};
`;
if(!selected||selected===1){console.log('LEVEL 1');
verify(shared+`
  go(310,180);go(868,180);go(590,105);if(!reduced.matches){
    const paperPoint={x:590,y:105};
    const restHeight=heightMap.samplePaper(paperPoint.x,paperPoint.y,0,0);
    const first=heightMap.warp.inRoom(paperPoint);
    heightMap.warp.update(contourTime+3);
    const second=heightMap.warp.inRoom(paperPoint);
    check(Math.hypot(first.x-second.x,first.y-second.y)>3&&Math.abs(heightMap.sample(second.x,second.y)-restHeight)<1e-7,
      'a moved point still has the same collision height as the painted paper');
  }
  reset();started=true;
  check(inkPools.length===4,'ink is already scattered at reset');
  for(const p of [...heightMap.guides,[300,885],[300,995]])go(...p);
  run(500,600,995);check(weight.position===0&&tutorial.stage==='ink','empty mouse gets mass lesson');
  go(230,915);run(180);go(190,1195);run(180);go(1050,1185);run(180);
  check(drop.ink>=requiredInk,'existing sources supply enough mass');
  go(300,1155);go(300,995);push(weight);run(400);
  check(gateOpening===1&&activationBlend>.95,'terrain seam and colour wave finish');
  go(980,1255);go(620,1355);run(650,596,1725);
  check(drop.y<passage.bottom&&tutorial.stage==='shed','full mouse stops at visible narrow banks');
  shedding=true;run(450,596,1715);shedding=false;go(596,1715);
  check(drop.y>passage.bottom,'small mouse crosses the entire seam');
  go(320,1775);run(100);check(unlocked,'second button opens exit');
  pointer=null;go(638,1810);branch();back();check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);for(const p of heightMap.lowerGuides)go(...p);go(well.x,well.y);
  check(exitWireProgress()===1,'exit wire fills its full measured length');finish();
  reset();check(tutorial.stage==='move'&&gateOpening===0&&inkPools.length===4,'replay restores first room');
`,load(1));}
if(!selected||selected===2){console.log('LEVEL 2');
verify(shared+`
  check(drop.ink===.76&&!spool.seated&&!bypassOpened,'second room starts with recoverable ink');
  go(700,520);run(500,700,1050);check(drop.y<900,'full mouse cannot enter the eyelet');
  shedding=true;run(295,700,1050);shedding=false;
  go(700,1090);check(tutorial.entered&&inkPools.some(p=>p.amount>.1),'entry leaves the ink stock outside');
  go(530,1120);run(60);check(!bypassOpened,'button alone cannot open bypass');
  go(415,1220);push(spool);
  go(530,1120);run(220);check(bypassOpened&&gateOpening===1,'spool plus separate button latches bypass');
  go(700,1090);for(const p of [...heightMap.guides].reverse())go(...p);go(700,550);
  for(let n=0;n<5&&drop.ink<.7;n++){const pool=inkPools.find(p=>p.amount>.01);if(!pool)break;go(pool.x,pool.y);run(200);}
  check(drop.ink>=.65,'released ink can be recovered outside');
  run(500,700,1090);check(drop.y<900,'full mouse needs the wide return route');
  go(700,430);for(const p of heightMap.bypassGuides)go(...p);
  for(const p of curve(topoLayout.gate.points))go(...p);
  for(const p of [...heightMap.returnGuides].reverse())go(...p);
  go(470,1440);go(490,1450);push(weight);run(400);
  check(lowerOpening===0&&!unlocked,'heavy weight still needs the power contact rerouted');
  go(795,1375);
  for(let i=0;i<6000&&!spool.atStart;i++){const p=spool.rail.point(spool.position);target={x:spool.x-p.tx*110,y:spool.y-p.ty*110};update();}
  run(250);check(spool.atStart&&lowerOpening===1,'returning the same spool powers the lower loop');
  go(750,1790);for(const p of curve(topoLayout.lowerGate.points))go(...p);go(700,2380);
  go(450,2500);pointer=null;go(361,2660);go(240,2530);go(226,2450);go(407,2390);go(705,2320);go(940,2430);go(1000,2680);go(957,2860);check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(700,2960);run(180);check(unlocked,'lower loop contact opens the iris after both weights');
  go(well.x,well.y);finish();
  reset();check(drop.ink===.76&&inkPools.length===0&&!spool.seated&&!bypassOpened&&lowerOpening===0&&!unlocked,'replay resets every second-room mechanism');
`,load(2));}

if(!selected||selected===3){console.log('LEVEL 3');
verify(shared+`
  const a={x:584,y:650},b={x:616,y:650};
  check(!inkConnection(a,b,[new InkDrop(600,674,0,.3)]),'visual proximity alone does not close a circuit');
  check(inkConnection(a,b,[new InkDrop(600,650,0,.3)]),'a continuous wet body joins both contacts');
  const deposit=(x,y,n=85)=>{go(x,y+75);go(x,y-25);shedding=true;run(n,x,y-25);run(30,x,y-135);shedding=false;go(x,y-135);run(300);};
  deposit(600,650);check(mechanisms.links[0]&&gateOpening===1,'first real expelled bridge opens its channel');
  go(710,650);for(const p of curve(topoLayout.gate.points))go(...p);
  go(910,1250);for(const p of curve(topoLayout.paths[0].points))go(...p);go(845,1450);
  check(mechanisms.firstLatched,'inside clamp holds the first passage mechanically');
  go(1100,1200);go(1180,1050);for(const p of curve(topoLayout.gate.points).reverse())go(...p);go(710,650);go(600,650);run(240);
  for(let i=0;i<4;i++){const pool=inkPools.find(p=>p.amount>.003);if(!pool)break;go(pool.x,pool.y);run(160);}
  check(drop.ink>.56&&!mechanisms.links[0]&&gateOpening===1,'limited ink is reclaimed while the clamp keeps the return open');
  go(710,650);for(const p of curve(topoLayout.gate.points))go(...p);deposit(930,1360);deposit(1210,1390);
  check(mechanisms.links[1]&&mechanisms.links[2],'both series breaks need actual fluid contact');
  go(1320,1250);go(1320,1490);go(1080,1590);
  for(const p of curve(topoLayout.lowerGate.points))go(...p);pointer=null;go(520,2240);branch();run(120);back();check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
  reset();inkPools=[new InkDrop(600,650,0,.3)];drop=new Drop(600,650);target={x:600,y:650};run(200);
  check(!mechanisms.links[0]&&drop.ink>.29,'collecting a bridge really breaks its electrical contact');
`,load(3));}

const pointerRoute=`
  const steer=(x,y)=>{
    const scale=baseScale*camera.zoom;
    pointerMove({clientX:width/2+(x-camera.x)*scale,clientY:height/2+(y-camera.y+sheetOffset())*scale*tilt});
  };
  const step=(n)=>{for(let i=0;i<n&&flowTime===null;i++)update();};
  const travel=(x,y,n=2200)=>{
    steer(x,y);
    for(let i=0;i<n&&flowTime===null&&Math.hypot(drop.x-x,drop.y-y)>6;i++)update();
    if(flowTime===null&&Math.hypot(drop.x-x,drop.y-y)>14)throw Error('Pointer route '+x+','+y+' blocked at '+drop.x.toFixed(1)+','+drop.y.toFixed(1)+' with ink '+drop.ink.toFixed(3));
  };
`;

if(!selected||selected===7){console.log('LEVEL 7');
verify(shared+pointerRoute+`
  travel(545,545);steer(540,750);step(77);
  check(mechanisms.fracture>0&&!mechanisms.rewind,'wet seam first warns under a heavy body');
  step(130);
  check(!mechanisms.rewind&&drop.y<topoLayout.fragile.top&&Math.abs(drop.ink-.76)<1e-8,'fall restores the safe bank and the ink stock');
  travel(545,505);shedding=true;step(255);shedding=false;
  for(const p of heightMap.guides)travel(...p);travel(970,1200);step(160);
  check(mechanisms.bridgeLatched&&gateOpening===1,'only the light crossing reaches the solid bypass contact');
  travel(1020,1090);
  for(const p of curve(topoLayout.gate.points).reverse())travel(...p);
  travel(545,505);step(250);
  for(let i=0;i<4&&drop.ink<.67;i++){
    const p=inkPools.find(p=>p.amount>.015);if(!p)break;travel(p.x,p.y);step(180);
  }
  check(drop.ink>=requiredInk,'original stock is recoverable from the solid bypass');
  travel(910,500);for(const p of curve(topoLayout.gate.points))travel(...p);
  travel(450,1390);travel(455,1410);pointer=null;push(weight);
  travel(720,1770);pointer=null;go(630,1740);branch();run(100);dash(360,1980);back();check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);step(160);finish();
`,load(7));}

if(!selected||selected===9){console.log('LEVEL 9');
verify(shared+pointerRoute+`
  travel(690,1130);step(100);
  check(mechanisms.companion.awake>.9&&!mechanisms.released,'captive visibly wakes without releasing');
  travel(890,920);step(140);
  check(!mechanisms.released,'the heavy plate alone cannot release the captive');
  travel(453,640);shedding=true;step(143);steer(453,530);step(30);shedding=false;travel(453,530);step(130);
  check(cupLoads[0]>=.28&&drop.ink>=.46,'single stock powers the cup and leaves enough body weight');
  travel(890,920);step(160);check(mechanisms.released,'loaded cup and plate release the captive');
  travel(453,666);step(245);
  check(mechanisms.released&&gateOpening===1&&cupLoads[0]<.04,'recovering the cup ink after release keeps the lift open');
  travel(690,1240);travel(710,1410);for(const p of curve(topoLayout.gate.points))travel(...p);
  travel(1000,1860);step(160);
  check(nearPoint(mechanisms.companion,topoLayout.waitAt,28)&&unlocked,'companion follows the opened route and waits at the exit');
  pointer=null;go(1000,1940);branch();catchStamp();go(1135,1950);go(855,2055);run(135);check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
`,load(9));}

if(!selected||selected===10){console.log('LEVEL 10');
verify(shared+pointerRoute+`
  for(const p of heightMap.guides)travel(...p);
  travel(735,1050);step(350);
  check(nearPoint(mechanisms.companion,drop,95),'companion follows the actual route around the bends');
  travel(plate.x,plate.y);step(180);
  check(mechanisms.holding&&mechanisms.blocked&&!mechanisms.assignment,'centred body opens the actuator but blocks the companion');
  travel(1034,1220);step(140);
  check(mechanisms.assignment&&!mechanisms.arrived,'offset body clears space for the small companion');
  travel(1090,1180);step(100);
  check(!mechanisms.arrived&&!unlocked,'releasing the brake before the companion arrives stops its progress');
  travel(1034,1220);step(530);
  check(mechanisms.arrived&&gateOpening===1&&unlocked,'companion crosses the small channel and opens the wide path');
  travel(740,1130);travel(530,1290);for(const p of curve(topoLayout.gate.points))travel(...p);
  travel(620,1920);pointer=null;go(570,1890);go(350,1930);go(260,1980);go(786,1945);dash(890,1945);check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
`,load(10));}

const finalRoute=`
  const along=(gate,reverse=false)=>{
    const route=[gate.points[0],...curve(gate.points)];
    if(reverse)route.reverse();
    for(const p of route)travel(...p);
  };
  const pour=(point,ticks)=>{
    travel(point.x,point.y+76);travel(point.x,point.y-30);
    shedding=true;step(ticks);steer(point.x,point.y-140);step(30);shedding=false;
    travel(point.x,point.y-140);step(220);
  };
  const collect=(x,y)=>{travel(x,y);step(235);};
  const totalInk=()=>drop.ink+shedAmount+inkPools.reduce((total,pool)=>total+pool.amount,0);
`;

if(!selected||selected===11){console.log('LEVEL 11');
verify(shared+pointerRoute+finalRoute+`
  const [entry,exit]=topoLayout.hatches;
  travel(entry.x,entry.y);step(25);
  check(mechanisms.layer==='under'&&heightMap===undersideMap,'the first hatch switches the terrain collider');
  steer(550,1260);step(400);
  check(drop.y<1135&&gateOpening===0,'underside fold stays closed with no ink on the upper cup');
  travel(entry.x,entry.y);step(25);
  check(mechanisms.layer==='surface'&&inkPools.length===0,'the same hatch returns the mouse to the upper sheet');
  pour(topoLayout.cups[0],145);
  check(cupLoads[0]>.30,'upper cup has enough free ink to lower the fold');
  const carried=drop.ink;
  travel(entry.x,entry.y);step(180);
  check(mechanisms.layer==='under'&&inkPools.length===0&&mechanisms.pools.surface.length>0&&Math.abs(drop.ink-carried)<.0001,'upper ink stays above while the body goes below');
  along(topoLayout.underside.gate);travel(745,1590);step(140);travel(590,1730);
  check(mechanisms.latched,'the underside catch opens the path above');
  travel(exit.x,exit.y);step(50);
  check(mechanisms.layer==='surface'&&drop.y>1700,'the far hatch reaches the lower pocket on the upper sheet');
  travel(1000,1680);along(topoLayout.gate,true);collect(922,700);
  check(drop.ink>.72,'the ink left on the upper sheet can be reclaimed');
  along(topoLayout.gate);travel(745,1930);step(410);
  check(mechanisms.powered&&unlocked,'recovered mass and the companion meet at the top exit');
  pointer=null;go(746,2050);branch();back();check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
  reset();
  check(heightMap===surfaceMap&&surfaceMap.opening===0&&undersideMap.opening===0,'replay restores both layers and closes the fold');
`,load(11));}

if(!selected||selected===12){console.log('LEVEL 12');
verify(shared+pointerRoute+finalRoute+`
  collect(345,520);collect(960,550);
  travel(365,755);pointer=null;push(weight);step(180);
  check(gateOpening===1&&!mechanisms.running,'the seated roller raises the clamp without starting feed');
  travel(627,1090);shedding=true;step(246);shedding=false;
  along(topoLayout.gate);travel(plate.x,plate.y);step(430);
  check(mechanisms.stopped&&sheetOffset()<-150&&unlocked,'the sheet moves as one coordinate system and stops at the light');
  pointer=null;go(782,1970);branch();catchStamp();go(970,2140);dash(855,2100);check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
`,load(12));}

if(!selected||selected===13){console.log('LEVEL 13');
verify(shared+pointerRoute+finalRoute+`
  const startInk=totalInk();
  travel(810,770);step(340);
  check(mechanisms.tankInk>.1,'free ink pulled into the drain is held by the reservoir');
  steer(topoLayout.drain.x,topoLayout.drain.y);step(480);
  check(mechanisms.hits>0&&!mechanisms.rewind&&drop.y<700,'unsafe suction recovers the light mouse at a safe pocket');
  check(Math.abs(totalInk()+mechanisms.tankInk-startInk)<1e-7,'suction preserves the full stock across recovery');
  collect(925,480);collect(960,700);
  travel(plate.x,plate.y);step(220);
  check(mechanisms.redirected&&mechanisms.tankInk===0&&gateOpening===1,'heavy body redirects suction and opens access to the reservoir');
  check(Math.abs(totalInk()-startInk)<1e-7,'reservoir releases all captured ink on the outlet side');
  along(topoLayout.gate);collect(topoLayout.tank.x,topoLayout.tank.y);
  travel(865,1590);travel(480,1590);travel(480,1490);pointer=null;push(weight);step(200);
  along(topoLayout.lowerGate);travel(840,2240);step(180);
  check(mechanisms.sent&&unlocked,'the side counterweight releases the companion from the grate');
  pointer=null;go(776,2230);branch();run(120);back();go(1040,2240);catchStamp();check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
`,load(13));}

if(!selected||selected===15){console.log('LEVEL 15');
verify(shared+pointerRoute+finalRoute+`
  travel(365,690);pointer=null;push(weight);step(100);
  check(gateOpening===0&&!unlocked,'the first weight needs an ink bridge before it powers the passage');
  pour(topoLayout.circuits[0],104);
  check(mechanisms.connected&&gateOpening===1,'physical contact across the bridge opens the second chamber');
  travel(735,875);travel(735,1070);along(topoLayout.gate);travel(890,1650);
  check(mechanisms.bridgeLatched&&mechanisms.connected,'the first bridge survived the crossing and latched from the far bank');
  shedding=true;step(190);
  for(const p of heightMap.guides)travel(...p);
  shedding=false;
  travel(970,2100);step(200);
  check(mechanisms.hold&&lowerOpening===1,'the small body reaches the wide return catch');
  along(topoLayout.lowerGate,true);collect(890,1620);collect(855,1700);
  along(topoLayout.gate,true);collect(610,997);
  check(drop.ink>.58&&!mechanisms.connected&&gateOpening===1,'the ink bridge can be reclaimed for weight two');
  along(topoLayout.gate);along(topoLayout.lowerGate);travel(475,2100);travel(470,2200);pointer=null;push(mechanisms.second);step(230);
  check(mechanisms.awakened&&unlocked,'the second weight raises the clamp and wakes the old ink bodies');
  pointer=null;go(613,2420);branch();dash(315,2650);go(416,2535);go(550,2495);run(100);go(791,2538);dash(884,2565);check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);finish();
`,load(15));}

if(!selected||selected===16){console.log('LEVEL 16');
verify(shared+pointerRoute+finalRoute+`
  const cup=topoLayout.cups[0];
  pour(cup,212);
  check(cupLoads[0]>=.52&&gateOpening===1,'the final side cup holds the narrow guide open');
  along(topoLayout.gate);travel(730,1690);step(220);
  check(mechanisms.returnOpen&&lowerOpening===1&&mechanisms.sent,'the far latch opens the wide passage for the whole party');
  along(topoLayout.lowerGate,true);collect(cup.x,cup.y);
  check(drop.ink>.77&&gateOpening===1&&lowerOpening===1,'the ink can be recovered while the final paths stay open');
  along(topoLayout.lowerGate);travel(plate.x,plate.y);step(560);
  check(unlocked&&mechanisms.party.every(actor=>nearPoint(actor,well,165))&&sheetOffset()<-220,'the paper feeds toward the light with all four companions');
  pointer=null;go(725,1935);branch();catchStamp();go(845,2010);run(110);go(546,2100);dash(466,2110);check(impressions.done,'branch '+impressions.index+' of '+impressions.stamps.length);go(well.x,well.y);run(250,well.x,well.y);
  check(flowTime!==null,'the whole party starts entering the white opening');
  for(let i=0;i<180&&!solved;i++)advanceFlow(stepTime);
  check(solved&&mechanisms.epilogueTime===0&&!completion.open,'the last portal starts the epilogue, not the usual dialog');
  mechanisms.advanceEpilogue(8);
  mechanisms.beginEpilogue();
  check(mechanisms.epilogueTime===8,'the epilogue cannot restart once triggered');
  mechanisms.advanceEpilogue(11);
  check(mechanisms.epilogueFinished&&completion.open,'the finish dialog follows the complete epilogue');
`,load(16));}
