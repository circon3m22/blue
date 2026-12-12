const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "../games/blue-game", file), "utf8");

function game(){
  const nodes=new Map();
  const screen={width:1366,height:768};
  const paint=new Proxy({}, {get(obj,key){ return obj[key]??(()=>{}); }});
  const node=()=>{
    const el={style:{},width:480,height:280,textContent:"",setAttribute(){},addEventListener(){},focus(){},
      classList:{add(){},remove(){},toggle(){}},getBoundingClientRect:()=>({...screen,left:0,top:0}),
      getContext:()=>paint,querySelector:()=>node(),querySelectorAll:()=>[]};
    return el;
  };
  const doc={body:node(),createElement:node,getElementById(id){
    if(!nodes.has(id))nodes.set(id,node());
    return nodes.get(id);
  }};
  const weapons=doc.getElementById("weapons");
  const slots=[node(),node(),node()];
  weapons.querySelectorAll=()=>slots;
  const sandbox=vm.createContext({document:doc,window:{},matchMedia:()=>({matches:false}),
    localStorage:{getItem:()=>null},Image:class {addEventListener(){}},
    requestAnimationFrame(){},screen});
  const source=read("game.js").replace(/setup\(\);\s*requestAnimationFrame\(frame\);\s*$/,"");
  vm.runInContext(read("maps.js")+source,sandbox);
  return {screen,nodes,slots,run:expr=>vm.runInContext(expr,sandbox)};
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
