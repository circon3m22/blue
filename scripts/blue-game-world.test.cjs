const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "../games/blue-game", file), "utf8");

function game(){
  const nodes=new Map(), listeners=new Map();
  const screen={width:1366,height:768};
  const paint=new Proxy({}, {get(obj,key){ return obj[key]??(()=>{}); }});
  const node=()=>{
    const events=new Map();
    const el={style:{},width:480,height:280,textContent:"",firstChild:{},append(...children){this.lastChild=children.at(-1);},setAttribute(){},focus(){},
      addEventListener(type,fn){events.set(type,fn);},emit(type,event){events.get(type)?.(event);},setPointerCapture(){},contains(target){return target===this;},
      classList:{add(){},remove(){},toggle(){}},getBoundingClientRect:()=>({...screen,left:0,top:0}),
      getContext:()=>paint,querySelector:()=>node(),querySelectorAll:()=>[]};
    return el;
  };
  const doc={body:node(),createElement:node,createTextNode:textContent=>({textContent}),
    elementFromPoint:x=>x>0?nodes.get("touch-dodge"):null,
    addEventListener:(type,fn)=>listeners.set(type,fn),getElementById(id){
    if(!nodes.has(id))nodes.set(id,node());
    return nodes.get(id);
  }};
  const weapons=doc.getElementById("weapons");
  const slots=[node(),node(),node()];
  weapons.querySelectorAll=()=>slots;
  const sandbox=vm.createContext({document:doc,window:{addEventListener(){}},Element:class {},matchMedia:()=>({matches:false}),
    localStorage:{getItem:()=>null},Image:class {addEventListener(){}},
    requestAnimationFrame(){return 1;},cancelAnimationFrame(){},screen});
  const source=read("game.js").replace(/setup\(\);\s*$/,"");
  vm.runInContext(read("maps.js")+source,sandbox);
  return {screen,nodes,slots,run:expr=>vm.runInContext(expr,sandbox),
    hit(target){doc.elementFromPoint=x=>x>0?target:null;},
    key(type,code,repeat=false){
      let prevented=false;
      listeners.get(type)({code,repeat,preventDefault:()=>{prevented=true;}});
      return prevented;
    }
  };
}

test("all enlarged maps have reachable exits and guards on walkable tiles",()=>{
  const {run}=game();
  const maps=JSON.parse(run("JSON.stringify(MAPS)"));
  assert.equal(maps.length,10);
  for(const [index,map] of maps.entries()){
    const {cols,rows, start, exit}=map;
    assert.ok(cols>=32&&rows>=19,map.name);
    const walls=new Set();
    for(let i=0;i<cols;i++){walls.add(i);walls.add((rows-1)*cols+i);}
    for(let i=0;i<rows;i++){walls.add(i*cols);walls.add(i*cols+cols-1);}
    for(const [x,y,w,h] of [...map.walls,...map.props]){
      assert.ok(x>=1&&y>=1&&x+w<cols&&y+h<rows&&w>0&&h>0,map.name);
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)walls.add(j*cols+i);
    }
    const key=([x,y])=>y*cols+x;
    const passable=new Set(),pending=[start];passable.add(key(start));
    for(let i=0;i<pending.length;i++){
      const [x,y]=pending[i];
      for(const point of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
        const k=key(point);
        if(walls.has(k)||passable.has(k))continue;
        passable.add(k);pending.push(point);
      }
    }
    for(const point of [start,exit,...map.dogs,...map.barrels]){
      assert.ok(point[0]>=1&&point[0]<cols-1&&point[1]>=1&&point[1]<rows-1,map.name);
      assert.ok(!walls.has(key(point))&&passable.has(key(point)),map.name+" "+point);
    }
    assert.ok(map.dogs.every(([, ,dir])=>[0,1,2,3].includes(dir)));
    run(`loadLevel(${index});tick(.016);render();`);
    assert.equal(run("world.width"),cols*20);
    assert.equal(run("world.height"),rows*20);
  }
  run("loadScene(HOUSE)");
  assert.equal(run("world.width"),24*20,"the house stays its original size");
});

test("canvas preserves square pixels, world aim and edges after a viewport resize",()=>{
  const {screen,run}=game();
  run("loadLevel(0)");
  assert.equal(run("world.stealth"),true);
  assert.ok(Math.abs(run("arena.width/arena.height")-1366/768)<.01);
  const a=JSON.parse(run("JSON.stringify(viewFor({width:680,height:420,player:{x:50,y:45}},480,270))"));
  assert.equal(a.x,0);
  assert.ok(a.y<0,"top HUD should not occlude the first walkable row");
  screen.width=390; screen.height=844;
  run("sizeArena()");
  assert.ok(Math.abs(run("arena.width/arena.height")-390/844)<.01);
  assert.equal(run("toWorld({u:.25,v:.5},{x:112,y:24,w:400,h:300}).x"),212);
  assert.equal(run("toWorld({u:.25,v:.5},{x:112,y:24,w:400,h:300}).y"),174);
});

test("knife cannot attack through cover or from the front",()=>{
  const {run}=game();
  assert.equal(run("knifeTarget({x:100,y:100},[{x:120,y:100,dir:0,hp:2}],0,()=>true)?.hp"),2);
  assert.equal(run("knifeTarget({x:140,y:100},[{x:120,y:100,dir:0,hp:2}],Math.PI,()=>true)"),null);
  assert.equal(run("knifeTarget({x:100,y:100},[{x:120,y:100,dir:0,hp:2}],0,()=>false)"),null);
  assert.equal(run("knifeTarget({x:90,y:100},[{x:120,y:100,dir:0,hp:2}],0,()=>true)"),null);
  assert.equal(run("knifeTarget({x:100,y:100},[{x:120,y:100,dir:0,hp:2,seesPlayer:true}],0,()=>true)"),null);
});

test("the first three stages only offer the knife and a rear strike takes the target out in one hit",()=>{
  const {run,slots}=game();
  for(let i=0;i<3;i++){
    run(`loadLevel(${i}); selectWeapon(0)`);
    assert.equal(run("selected===KNIFE"),true);
    assert.equal(slots[1].hidden,true);
  }
  const value=run(`(() => {
    world.player={x:100,y:100,dir:0,hp:3};
    world.grid.fill(0);world.barrels=[];
    const target={x:119,y:100,dir:0,hp:2,search:0}, other={x:138,y:99,dir:0,hp:1,search:0};
    world.enemies=[target,other];world.left=2;
    attack();
    return target.hp===0&&other.hp===1&&other.search===0&&world.left===1&&world.bullets.length===0;
  })()`);
  assert.equal(value,true);
  run("loadLevel(3)");
  assert.equal(run("selected"),0);
  assert.equal(slots[1].hidden,false);
});

test("every guard on the first three levels walks a clear route both ways and pauses",()=>{
  const {run}=game();
  for(let stage=0;stage<3;stage++){
    run(`loadLevel(${stage})`);
    const report=JSON.parse(run(`JSON.stringify(world.enemies.map(guard=>{
      const route=guard.patrol;
      if(!route)return {missing:true};
      const [a,b]=route.stops;
      const tiled=length(b.x-a.x,b.y-a.y);
      let clear=true;
      for(let d=0;d<=tiled;d+=2){
        const x=a.x+(b.x-a.x)*d/tiled,y=a.y+(b.y-a.y)*d/tiled;
        if(collision(x,y)||world.barrels.some(barrel=>length(x-barrel.x,y-barrel.y)<8))clear=false;
      }
      const initialPause=route.wait;
      // No player in this patrol-only simulation.
      let moved=false,reached=false,reversed=false,paused=false;
      for(let f=0;f<500;f++){
        world.time+=.034;
        walkPatrol(guard,.034);
        if(length(a.x-guard.x,a.y-guard.y)>8)moved=true;
        if(length(b.x-guard.x,b.y-guard.y)<1&&route.index===0){reached=true;paused ||= route.wait>1;}
        if(reached&&length(a.x-guard.x,a.y-guard.y)<1&&route.index===1){reversed=true;break;}
      }
      return {clear,tiled,initialPause,moved,reached,reversed,paused};
    }))`));
    assert.ok(report.every(x=>x.clear&&x.tiled>=20&&x.initialPause>2&&x.moved&&x.reached&&x.reversed&&x.paused),
      `level ${stage+1}: ${JSON.stringify(report)}`);
  }
});

test("guard cones reuse stationary geometry and update on motion, turning and destroyed cover",()=>{
  const {run}=game();
  const result=run(`(() => {
    loadLevel(0);
    world.grid.fill(0);
    world.barrels=[{x:124,y:100,live:true},{x:147,y:100,live:true}];
    const guard={x:100,y:100,dir:0,hp:1};
    const initial=guardCone(guard,86);
    const still=guardCone(guard,86)===initial;
    const clipped=initial[9][0]<130;
    guard.y=101;
    const moved=guardCone(guard,86)!==initial;
    guard.dir=1;
    const turned=guardCone(guard,86)[9][1]>170;
    guard.y=100;guard.dir=0;
    const preBlast=guardCone(guard,86);
    bulletTick({x:118,y:100,dir:0,range:80,speed:30},.1);
    const exposed=guardCone(guard,86);
    return still&&clipped&&moved&&turned&&preBlast!==exposed&&exposed[9][0]===186&&
      world.coverRevision===2&&world.barrels.every(b=>!b.live)&&
      visible(guard,{x:180,y:100});
  })()`);
  assert.equal(result,true);
});

test("dynamic effects are culled outside the canvas without dropping edge pixels or changing world state",()=>{
  const {run}=game();
  const result=JSON.parse(run(`JSON.stringify((()=>{
    loadLevel(4);
    arena.width=150; arena.height=150;
    world.enemies=[]; world.barrels=[];
    world.shake=.17; world.time=Math.PI/62;
    const {x,y}=viewFor(world,arena.width,arena.height);
    world.bullets=[{x:x-80,y:y+60,grenade:true,range:60},{x:x+153,y:y+60,dir:0}];
    world.explosions=[{x:x-90,y:y+50,radius:42,life:.30},{x:x+158,y:y+50,radius:42,life:.30}];
    world.particles=[{x:x-80,y:y+30,size:4,color:"outside"},{x:x-3,y:y+30,size:4,color:"edge"}];
    const before=JSON.stringify([world.bullets,world.explosions,world.particles]);
    const drawn=[];
    const previousBox=box, previousPoly=poly;
    box=(g,x,y,w,h,color)=>drawn.push(color);
    poly=(g,points,color)=>drawn.push(color);
    try {render();} finally {box=previousBox;poly=previousPoly;}
    return {drawn,unchanged:before===JSON.stringify([world.bullets,world.explosions,world.particles])};
  })())`));
  assert.equal(result.unchanged,true);
  assert.ok(result.drawn.includes("edge"));
  assert.ok(result.drawn.includes("#fff2bf"),"a bullet trail reaches the canvas edge");
  assert.ok(result.drawn.includes("#a3412d"),"a blast ring reaches the canvas edge");
  assert.ok(!result.drawn.includes("outside"));
  assert.ok(!result.drawn.includes("#fd985a"),"an offscreen grenade is not painted");
  assert.equal(result.drawn.filter(c=>c==="#a3412d").length,1);
});

test("ray broad phase exactly matches circular cover on all stages, including destroyed barrels",()=>{
  const {run}=game();
  const report=JSON.parse(run(`JSON.stringify((()=>{
    const expected=(x,y,angle,max,withBarrels=true)=>{
      const dx=Math.cos(angle),dy=Math.sin(angle);
      for(let d=3;d<max;d+=3){
        const px=x+d*dx,py=y+d*dy;
        if(wallAt(px,py)||(withBarrels&&world.barrels.some(b=>b.live&&length(px-b.x,py-b.y)<6)))return d;
      }
      return max;
    };
    let seed=127,compared=0;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
    for(let i=0;i<MAPS.length;i++){
      loadLevel(i);
      for(let j=0;j<800;j++){
        const source=world.enemies[j%world.enemies.length];
        let x=source.x+(random()-.5)*30,y=source.y+(random()-.5)*30;
        if(j%13===0&&world.barrels.length){
          const b=world.barrels[j%world.barrels.length];
          x=b.x+(random()-.5)*18;y=b.y+(random()-.5)*18;
          b.live=!b.live;
        }
        const args=[x,y,random()*2*Math.PI,25+random()*128,j%7!==0];
        if(ray(...args)!==expected(...args))return {mismatch:{map:i,args}};
        ++compared;
      }
    }
    world.grid.fill(0);
    world.barrels=[{x:109,y:100,live:true}];
    const edge=[ray(100,94,0,20),ray(100,94.001,0,20),ray(100,94,0,20,false)];
    return {compared,edge};
  })())`));
  assert.deepEqual(report,{compared:8000,edge:[20,9,20]});
});

test("retry and pause require a new key press without changing normal held controls",()=>{
  const {run,key}=game();
  run("setup();loadLevel(9)");
  assert.equal(key("keydown","ArrowDown"),true);
  run("tick(.025)");
  const moving=run("world.player.y");
  assert.ok(moving>370);
  assert.equal(key("keydown","ArrowDown",true),true);
  run("tick(.025)");
  assert.ok(run("world.player.y")>moving,"normal held movement continues with repeat events");

  run("world.player.hp=1;damagePlayer()");
  assert.equal(run("mode"),"dead");
  run("action()");
  assert.equal(run("mode"),"play");
  assert.equal(key("keydown","ArrowDown",true),true,"ignored repeats still must not scroll the page");
  run("tick(.025)");
  assert.equal(run("world.player.y"),370,"old direction cannot restart movement on retry");
  key("keyup","ArrowDown");
  key("keydown","ArrowDown");
  run("tick(.025)");
  assert.ok(run("world.player.y")>370);
  key("keyup","ArrowDown");

  key("keydown","Space");
  run("tick(.025)");
  assert.ok(run("world.cooldown")>0);
  assert.equal(key("keydown","Space",true),true);
  run("for(let i=0;i<15;i++)tick(.025)");
  assert.ok(run("world.cooldown")>.2,"normal held fire still fires again after its cooldown");
  run("pause()");
  assert.equal(run("mode"),"pause");
  run("action(); for(let i=0;i<35;i++)tick(.025)");
  assert.equal(run("world.cooldown"),0);
  assert.equal(key("keydown","Space",true),true);
  run("tick(.025)");
  assert.equal(run("world.cooldown"),0,"old fire cannot resume from a repeat");
  assert.equal(run("world.bullets.some(b=>!b.enemy)"),false);
  key("keyup","Space");
  key("keydown","Space");
  run("tick(.025)");
  assert.ok(run("world.cooldown")>0,"new fire still works");
});


test("the second touch can dodge while steering without a compatibility click",()=>{
  const {run,nodes}=game();
  run("setup();loadLevel(7);let dodgeCalls=0;const actualDodge=dodge;dodge=()=>{dodgeCalls++;actualDodge()}");
  const stick=nodes.get("stick"),dash=nodes.get("touch-dodge");
  stick.emit("pointerdown",{pointerId:1,button:0,clientX:683,clientY:345,preventDefault(){}});
  const press={pointerId:2,button:0,clientX:10,clientY:10,isPrimary:false};
  dash.emit("pointerdown",press);
  dash.emit("pointerup",{...press,pointerId:3});
  assert.equal(run("world.dodgeCooldown"),0,"another release cannot activate the button");
  assert.equal(run("dodgePointer"),2);
  dash.emit("pointerup",press);
  assert.equal(run("world.dodgeCooldown"),.85);
  assert.equal(run("JSON.stringify(world.dodgeVector)"),"[0,-1]");
  assert.equal(run("stickPointer"),1,"the original direction remains held");
  dash.emit("click",{detail:1});
  assert.equal(run("dodgeCalls"),1,"a compatibility click must not trigger another action");
});

test("dodge ignores a dragged-off, canceled or reset press and retains keyboard activation",()=>{
  const {run,nodes}=game();
  run("setup();loadLevel(7)");
  const dash=nodes.get("touch-dodge");
  const p={pointerId:2,button:0,clientX:10,clientY:10};
  dash.emit("pointerup",p);
  dash.emit("pointerdown",p);
  dash.emit("pointerup",{...p,clientX:-50});
  assert.equal(run("world.dodgeCooldown"),0,"release outside the control cancels the press");
  for(const type of ["pointercancel","lostpointercapture"]){
    dash.emit("pointerdown",p);
    dash.emit(type,p);
    dash.emit("pointerup",p);
    assert.equal(run("world.dodgeCooldown"),0,type);
  }
  dash.emit("pointerdown",p);
  run("pause();action()");
  dash.emit("pointerup",p);
  assert.equal(run("world.dodgeCooldown"),0,"an old pointer cannot dodge after resume");
  dash.emit("click",{detail:0});
  assert.equal(run("world.dodgeCooldown"),.85,"keyboard and assistive activation keep the native button path");
});

test("an unlocked weapon switches on the second finger's release while steering",()=>{
  const {run,nodes,slots,hit}=game();
  run("saved={0:10,1:15,2:19,3:22,4:30};setup();loadLevel(6);let switches=0;const actualSelect=selectWeapon;selectWeapon=i=>{switches++;actualSelect(i)}");
  const shotgun=slots[1], launcher=slots[2];
  const touch={pointerType:"touch",isPrimary:false,pointerId:2,button:0,clientX:10,clientY:10};
  nodes.get("stick").emit("pointerdown",{...touch,pointerId:1,isPrimary:true,clientX:700,clientY:384,preventDefault(){}});
  hit(shotgun);
  shotgun.emit("pointerdown",touch);
  shotgun.emit("pointerup",{...touch,pointerId:3});
  assert.equal(run("selected"),0,"another release cannot switch weapons");
  shotgun.emit("pointerup",touch); // No click is dispatched for this finger.
  assert.equal(run("selected"),1);
  shotgun.onclick();
  assert.equal(run("switches"),1,"if a browser sends a click too, do not process the same change twice");
  assert.equal(run("stickPointer"),1,"the original direction remains held");
  assert.ok(run("movement()[0]")>0);

  hit(launcher);
  launcher.emit("pointerdown",{...touch,pointerId:4});
  assert.equal(run("selected"),1,"pressing alone must not switch weapons");
  launcher.emit("pointerup",{...touch,pointerId:4});
  assert.equal(run("selected"),2);
  slots[0].onclick();
  assert.equal(run("selected"),0,"ordinary mouse, keyboard or single tap still use click");
});

test("secondary weapon touches respect locked slots, drag-off, cancellation, and pause",()=>{
  const {run,slots,hit}=game();
  run("saved={0:10,1:15};setup();loadLevel(6)");
  const shotgun=slots[1], launcher=slots[2];
  const touch={pointerType:"touch",isPrimary:false,pointerId:2,button:0,clientX:10,clientY:10};
  hit(launcher);
  assert.equal(launcher.disabled,true);
  launcher.emit("pointerdown",touch);
  launcher.emit("pointerup",touch);
  assert.equal(run("selected"),0,"locked weapons ignore a second touch");
  hit(shotgun);
  for(const changed of [{isPrimary:true},{button:2},{pointerType:"mouse"}]){
    shotgun.emit("pointerdown",{...touch,...changed});
    shotgun.emit("pointerup",{...touch,...changed});
    assert.equal(run("selected"),0,"primary taps and mouse buttons use the native path");
  }
  shotgun.emit("pointerdown",touch);
  shotgun.emit("pointerup",{...touch,clientX:-50});
  assert.equal(run("selected"),0,"release outside the control cancels the press");
  for(const type of ["pointercancel","lostpointercapture"]){
    shotgun.emit("pointerdown",touch);
    shotgun.emit(type,touch);
    shotgun.emit("pointerup",touch);
    assert.equal(run("selected"),0,type);
  }
  shotgun.emit("pointerdown",touch);
  run("pause();action()");
  shotgun.emit("pointerup",touch);
  assert.equal(run("selected"),0,"an old pointer cannot select after resume");
  shotgun.emit("pointerdown",touch);
  shotgun.emit("pointerup",touch);
  assert.equal(run("selected"),1,"a new press still works after resume");
});

test("secondary touch pauses and resumes with the previous movement and fire contacts still down",()=>{
  const {run,nodes,hit}=game();
  run('setup();loadLevel(3);stickPointer=21;touchVector=[1,0];firePointer=22;');
  const pause=nodes.get("pause"), resume=nodes.get("action"),hud=nodes.get("game-hud"),overlay=nodes.get("overlay");
  function touch(id,x=12){return {pointerType:"touch",pointerId:id,button:0,isPrimary:false,clientX:x,clientY:9,preventDefault(){this.cancelled=true;}};}
  hit(pause);
  const down=touch(31);pause.emit("pointerdown",down);
  assert.equal(down.cancelled,true);assert.equal(run('mode'),"play");
  pause.emit("pointerup",touch(99));assert.equal(run('mode'),"play");
  pause.emit("pointerup",touch(31));
  assert.equal(run('mode'),"pause");assert.equal(hud.inert,true);assert.equal(overlay.hidden,false);
  assert.equal(run('stickPointer===null&&touchVector===null&&firePointer===null'),true);
  pause.onclick();assert.equal(run('mode'),"pause","a late compatibility click must not resume");
  hit(resume);resume.emit("pointerdown",touch(32));resume.emit("pointerup",touch(32));
  assert.equal(run('mode'),"play");assert.equal(overlay.hidden,true);assert.equal(hud.inert,false);
  resume.onclick();assert.equal(run('mode'),"play","a late overlay click is ignored after resume");
  nodes.get("stick").emit("pointermove",touch(21));
  nodes.get("touch-action").emit("pointerup",touch(22));
  assert.equal(run('stickPointer===null&&touchVector===null&&firePointer===null'),true,"the old live contacts cannot drive the resumed world");
});

test("secondary pause and resume require a deliberate release inside; ordinary activation remains",()=>{
  const {run,nodes,hit,key}=game();
  run('setup();loadLevel(3);stickPointer=21;touchVector=[1,0];');
  const pause=nodes.get("pause"),resume=nodes.get("action");
  function touch(id,x=12){return {pointerType:"touch",pointerId:id,button:0,isPrimary:false,clientX:x,clientY:9,preventDefault(){this.cancelled=true;}};}
  hit(pause);
  pause.emit("pointerdown",touch(41));pause.emit("pointerup",touch(41,-1));
  assert.equal(run('mode'),"play");assert.equal(run('stickPointer'),21);
  pause.emit("pointerdown",touch(42));pause.emit("pointercancel",touch(42));pause.emit("pointerup",touch(42));assert.equal(run('mode'),"play");
  pause.emit("pointerdown",touch(43));pause.emit("lostpointercapture",touch(43));pause.emit("pointerup",touch(43));assert.equal(run('mode'),"play");
  const stick={...touch(21),isPrimary:true};pause.emit("pointerdown",stick);pause.emit("pointerup",stick);assert.equal(run('mode'),"play","the original movement contact cannot activate pause");
  const primaryLabel={...touch(44),isPrimary:true};pause.emit("pointerdown",primaryLabel);pause.emit("pointerup",primaryLabel);
  assert.equal(run('mode'),"pause","a different live contact may be reported primary");
  hit(resume);resume.emit("pointerdown",primaryLabel);resume.emit("pointerup",primaryLabel);assert.equal(run('mode'),"play");
  pause.emit("pointerdown",primaryLabel);pause.emit("pointerup",primaryLabel);assert.equal(run('mode'),"play","ordinary touch remains on click without a held contact");
  pause.onclick();assert.equal(run('mode'),"pause");
  hit(resume);resume.emit("pointerdown",touch(45));resume.emit("pointerup",touch(45,-1));assert.equal(run('mode'),"pause");
  resume.emit("pointerdown",touch(46));resume.emit("pointercancel",touch(46));resume.emit("pointerup",touch(46));assert.equal(run('mode'),"pause");
  resume.onclick();assert.equal(run('mode'),"play");
  key("keydown","Escape");assert.equal(run('mode'),"pause");key("keydown","Escape");assert.equal(run('mode'),"play");
  hit(pause);pause.emit("pointerdown",touch(47));pause.emit("pointerup",touch(47));assert.equal(run('mode'),"play","no shortcut without an active game contact");
  run('showOverlay("dead","Сила выбыла","Повтори уровень с начала.","Повторить",()=>loadLevel(level))');
  hit(resume);resume.emit("pointerdown",touch(48));resume.emit("pointerup",touch(48));assert.equal(run('mode'),"dead","do not add multi-touch shortcuts to retry or level transitions");
});


test("adding motion or fire while the weapon finger is down does not swallow the primary touch release",()=>{
  const {run,slots,hit}=game();
  run("saved={0:10,1:15};setup();loadLevel(3);var selects=0;var originalSelect=selectWeapon;selectWeapon=(i)=>{selects++;originalSelect(i)};");
  const shotgun=slots[1],touch={pointerType:"touch",isPrimary:true,pointerId:51,button:0,clientX:10,clientY:10};
  for(const contacts of ['stick','fire','both']){
    const stick=contacts!=="fire",fire=contacts!=="stick";
    run("resetInput();selected=0;selects=0;");hit(shotgun);
    shotgun.emit("pointerdown",touch);assert.equal(run('selected'),0);
    if(stick)run("stickPointer=52;touchVector=[1,0];");if(fire)run("firePointer=53;");
    shotgun.emit("pointerup",{...touch,pointerId:99});assert.equal(run('selected'),0);
    shotgun.emit("pointerup",touch);assert.equal(run('selected'),1);assert.equal(run('selects'),1);
    shotgun.onclick();assert.equal(run('selects'),1,"a compatibility click does not reselect");
    assert.equal(run('stickPointer'),stick?52:null);assert.equal(run('firePointer'),fire?53:null);
  }
  run("resetInput();selected=0;firePointer=53;");
  shotgun.emit("pointerdown",touch);shotgun.emit("pointerup",{...touch,clientX:-50});assert.equal(run('selected'),0);
  for(const type of ["pointercancel","lostpointercapture"]){
    shotgun.emit("pointerdown",touch);shotgun.emit(type,touch);shotgun.emit("pointerup",touch);assert.equal(run('selected'),0);
  }
  run("resetInput();selected=0;");
  shotgun.emit("pointerdown",touch);shotgun.emit("pointerup",touch);assert.equal(run('selected'),0,"lone primary touch still uses click");
  shotgun.onclick();assert.equal(run('selected'),1);
});


test("menu cover fills the viewport instead of growing to the cover image aspect ratio",()=>{
  const css=read("style.css");
  const cover=css.match(/(?:^|\n)\.cover\s*\{([^}]*)\}/)?.[1]??"";
  assert.match(cover,/\bheight:\s*100%\s*;/,"the relative cover needs a definite height for its 100% image");
  assert.match(css,/#art\s*\{[^}]*object-fit:\s*cover\b/,"keep original artwork and cover fit");
  assert.match(css,/\.level-list\s*\{[^}]*min-height:\s*0[^}]*overflow-y:\s*auto\b/,"the list must scroll inside the bounded cover");
});
