/*
 * Deterministic staged captures from Blue Game's actual render(), not game rules.
 * Dependency is only needed to regenerate art: install @napi-rs/canvas separately,
 * then run with NODE_PATH pointing to that installation's node_modules.
 */
const {createCanvas, Image} = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname,'../..');
const game = path.join(root,'games/blue-game');
const library = path.join(root,'launcher/assets/library');
const source = name => fs.readFileSync(path.join(game,name),'utf8');

function capture(shot){
  const {w,h,x,y}=shot;
  const canvas=createCanvas(w,h);
  const title=createCanvas(112,39), image=createCanvas(320,184);
  const nodes=new Map();
  const stub=()=>({style:{},hidden:false,classList:{add(){},remove(){},toggle(){}},
    setAttribute(){},addEventListener(){},focus(){},querySelectorAll(){return[]},querySelector(){return stub();}});
  const arena=Object.assign(stub(),{
    getContext:()=>canvas.getContext('2d'),
    get width(){return w;},get height(){return h;},
    getBoundingClientRect:()=>({width:w,height:h,left:0,top:0})
  });
  const doc={body:stub(), createElement:()=>createCanvas(1,1),getElementById(id){
    if(id==='arena')return arena;
    if(id==='title')return title;
    if(id==='art')return image;
    if(!nodes.has(id))nodes.set(id,stub());
    return nodes.get(id);
  }};
  let rng=shot.seed;
  const math=Object.create(Math);
  math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
  class LocalImage extends Image {
    addEventListener(){}
    set src(value){super.src=fs.readFileSync(path.join(game,value));}
    get src(){return super.src;}
  }
  const sandbox=vm.createContext({document:doc,window:{},matchMedia:()=>({matches:false}),
    localStorage:{getItem:()=>null},Image:LocalImage,Math:math,shot,requestAnimationFrame(){}});
  const script=source('game.js').replace(/setup\(\);\s*requestAnimationFrame\(frame\);\s*$/,'');
  vm.runInContext(source('maps.js')+script+`
    let captured=null;
    viewFor=()=>({x:shot.x,y:shot.y,w:shot.w,h:shot.h});
    loadLevel(MAPS.length-1);
    world.time=9.14;world.shake=0;world.hurt=0;
    selected=shot.weapon;
    world.player={x:shot.hero[0],y:shot.hero[1],dir:facing(Math.cos(shot.hero[2]),Math.sin(shot.hero[2])),hp:3,walk:17,stepFrameUntil:10};
    if(collision(world.player.x,world.player.y))throw Error('player inside cover');
    world.flash=.055;world.flashAngle=shot.hero[2];
    for(const [i,x,y,a,down=0] of shot.guards){
      const e=world.enemies[i];
      if(collision(x,y))throw Error('guard inside cover: '+i);
      Object.assign(e,{x,y,dir:facing(Math.cos(a),Math.sin(a)),hp:down?0:e.hp,search:down?0:1,walk:i*6,stepFrameUntil:10});
      if(!down){e.aim=a;e.warning=i%2?.15:0;e.seesPlayer=i%2===0;}
    }
    world.bullets=shot.shots.map(([x,y,dir,enemy])=>({x,y,dir,enemy:Boolean(enemy)}));
    world.explosions=shot.blasts.map(([x,y,radius,life])=>({x,y,radius,life}));
    for(const [x,y,radius,life] of shot.blasts){
      const barrel=world.barrels.find(b=>length(x-b.x,y-b.y)<12);
      if(barrel)barrel.live=false;
      for(let i=0;i<36;i++){
        const a=Math.random()*TAU,d=5+Math.sqrt(Math.random())*(radius*.47);
        world.particles.push({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,size:i%11===0?3:1+i%2,
          color:['#ac4e38','#d27940','#ffc16d','#ffecaa','#442e37'][i%5]});
      }
    }
    render();captured=MAPS[level].name;
  `,sandbox);
  // Low localized glow grades the flames for the cover without changing gameplay.
  const g=canvas.getContext('2d');
  g.setTransform(1,0,0,1,0,0);
  for(const [wx,wy,r,life] of shot.blasts){
    const cx=wx-x,cy=wy-y,rr=r*.78;
    const glow=g.createRadialGradient(cx,cy,1,cx,cy,rr);
    glow.addColorStop(0,life>.24?'#ffd48532':'#ed875726');
    glow.addColorStop(.44,'#ec784629');glow.addColorStop(1,'#ed744400');
    g.fillStyle=glow;g.fillRect(cx-rr,cy-rr,rr*2,rr*2);
  }
  const vignette=g.createRadialGradient(w*.52,h*.52,h*.22,w*.53,h*.49,w*.58);
  vignette.addColorStop(0,'#11101d00');vignette.addColorStop(.68,'#11101d12');
  vignette.addColorStop(1,'#12101c4a');
  g.fillStyle=vignette;g.fillRect(0,0,w,h);
  if(w*9!==h*16)throw Error('capture is not 16:9');
  return canvas;
}

const full=capture({
  seed:2412,w:752,h:423,x:-36,y:-1,hero:[363,305,-1.7],weapon:2,
  guards:[[0,88,77,2.4],[1,225,77,0,1],[2,437,89,1.3],[3,612,80,2.3],
    [4,107,148,0,1],[5,579,157,2.37],[6,194,228,-.21],[7,483,224,2.6],
    [8,115,349,-.25],[9,552,354,-2.62],[10,364,214,1.34]],
  blasts:[[350,230,96,.26],[510,210,90,.32],[110,150,90,.18],[110,330,53,.28]],
  shots:[[351,249,-1.7],[354,262,-1.7],[358,279,-1.7],[374,260,1.37,1],[368,241,1.4,1],
     [469,231,2.62,1],[445,242,2.63,1],[428,250,2.65,1],[411,260,2.64,1],
     [205,224,-.21,1],[222,221,-.22,1],[239,216,-.22,1],[575,174,2.34,1],
     [560,189,2.34,1],[127,344,-.27,1],[142,340,-.27,1],[158,335,-.28,1],
     [536,344,-2.62,1],[515,331,-2.62,1],[634,101,2.2,1]]
});
const menu=capture({
  seed:1724,w:400,h:225,x:195,y:125,hero:[477,289,-1.66],weapon:1,
  guards:[[6,199,237,-.12],[7,485,210,1.57],[5,552,250,2.96],[9,558,321,-2.76],
    [10,359,211,0,1],[4,101,144,0,1]],
  blasts:[[510,210,102,.27],[350,230,80,.18],[564,343,60,.32]],
  shots:[[468,254,-1.9],[475,242,-1.65],[480,232,-1.46],[490,228,-1.43],
     [487,223,1.54,1],[485,240,1.58,1],[484,259,1.61,1],[531,255,2.96,1],
     [515,260,2.94,1],[531,309,-2.76,1],[514,303,-2.76,1],[493,296,-2.76,1],
     [237,231,-.12,1],[258,228,-.12,1],[280,225,-.12,1],[302,223,-.12,1]]
});
function scale(canvas,m){
  const output=createCanvas(canvas.width*m,canvas.height*m);
  const ctx=output.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.drawImage(canvas,0,0,output.width,output.height);
  return output;
}
fs.writeFileSync(path.join(library,'blue-game.png'),full.toBuffer('image/png'));
fs.writeFileSync(path.join(library,'blue-game-wallpaper.png'),scale(full,2).toBuffer('image/png'));
fs.writeFileSync(path.join(game,'art/menu-firefight.webp'),scale(menu,3).toBuffer('image/webp',90));
