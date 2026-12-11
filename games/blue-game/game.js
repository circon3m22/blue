"use strict";

const $ = id => document.getElementById(id);
const arena = $("arena");
const ctx = arena.getContext("2d");
const W = arena.width, H = arena.height, T = 20, COLS = 24, ROWS = 14;
const TAU = Math.PI * 2;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const weaponRequirements = [0, 2, 5];
const weaponNames = ["Пистолет", "Дробовик", "Гранатомёт"];
const DIR = [[1,0],[0,1],[-1,0],[0,-1]];
const COLORS = [
  ["#51554c","#56594f","#474c46","#70766a","#a0a393","#c58c50"],
  ["#584b48","#615350","#4e4340","#82726a","#b69a88","#ca764e"],
  ["#3c5050","#435757","#354646","#617675","#8f9a87","#c59657"],
  ["#4c454d","#544c57","#443e47","#74647d","#a5909d","#c37b55"],
  ["#54473a","#5b4e40","#4d4136","#826e53","#aa9170","#d3924b"],
  ["#49535b","#515d62","#414950","#697779","#99a19b","#bd925c"],
  ["#78473e","#845246","#633b35","#9d6350","#bd9071","#dbab6d"]
];
const GUNS = [
  {delay:.32, spread:[0], range:256, speed:450, damage:1},
  {delay:1.16, spread:[-.23,-.14,-.07,0,.07,.14,.23], range:128, speed:360, damage:1},
  {delay:2.46, spread:[0], range:129, speed:186, damage:3}
];

function box(g,x,y,w,h,color) {
  g.fillStyle = color;
  g.fillRect(Math.round(x),Math.round(y),w,h);
}
function poly(g,points,color) {
  g.fillStyle=color;
  g.beginPath();
  points.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
  g.closePath();
  g.fill();
}
function pixelSprite(g, rows, ink, x, y, s, mirror=false) {
  rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
    if (ink[ch]) box(g,x+(mirror?row.length-1-i:i)*s,y+j*s,s,s,ink[ch]);
  }));
}
const DOG_INK = {
  x:"#17191d", o:"#bc6c36", h:"#dd934a", s:"#87452d", w:"#dfc99a",
  z:"#eee2b8", b:"#35496a", l:"#71848a", r:"#9c4938", g:"#42503b", n:"#6e7850"
};
const SHIBA = [
  [
    "...................", "....xx.......x.....", "....xox.....xhx....", "...xhosx...xhhx....",
    "...xhhoxxxxxohx....", "...xhhhhhhhhhox....", "..xohhhhhhhhhoox...", "..xhhxxhhohhhox...",
    "..xhhxxhwwxhhox....", "...xwzzwxxxwwx.....", "...xwzwxxxzzwx.....", "....xxxwxwwxx..xx..",
    "...xobxxxxxx..xwhx.", "...xoxlbblbxxxhhx..", "....xxblbbboooox...",
    "....xohxxxoooxx....", "....xwwx..xox......", ".....xx....xx......"
  ],
  [
    "...................", "....xx.......x.....", "....xox.....xhx....", "...xhosx...xhhx....",
    "...xhhoxxxxxohx....", "...xhhhhhhhhhox....", "..xohhhhhhhhhoox...", "..xhhhhhhhoooox....",
    "...xooohooosox.....", "....xxooosxxx......", "...xobxxxbbx...xx..", "...xoxllbbbx..xwhx.",
    "...xoxbllbbxxxhhx..", "....xxblbbboooox...", "....xohxxxoooxx....",
    "....xowx..xox......", ".....xx....xx......", "..................."
  ],
  [
    "...................", "........xx.........", ".......xhox...x....", ".......xhsx..xhx...",
    "......xhhhxxxxhx...", ".....xohhhhhhx.....", ".....xohhxxhoox....", "......xhhxowwwoxx..",
    "......xwwwwzwwxxx..", ".......xwwxwwxwx...", "...xx..xrrxxxxxx...", "..xwhxxllbbbxox....",
    "...xhhoxbbbbxox....", "....xoooxbbxx......", ".....xxhooxox......",
    ".......xowxwx......", "........xx.xx......", "..................."
  ]
];
const DACH = [
  [
    "...................", ".......xxxxx.......", "......xsoooox......", ".....xssooossx.....",
    "....xssxooxsssx....", "....xssxssxsssx....", "....xssossxsssx....", "....xsssoosxssx....",
    ".....xxsoosxxx.....", ".....xsoooox.......", "....xgxxoxxgx......", "....xgnnggngx......",
    "...xosxgggxsox...x.", "...xosxgggxsox..xox", "....xxggggxxxxxosx.",
    ".....xggggxsxxxsx..", ".....xsxxxssxxx....", "......x...x........"
  ],
  [
    "...................", ".......xxxxx.......", "......xsoooox......", ".....xssooossx.....",
    "....xsssooosssx....", "....xsssooosssx....", "....xssxooxsssx....", "....xssxxxxsssx....",
    ".....xxsssxxxx.....", ".....xssoosx.......", "....xgxxsxxgx......", "....xgnnggngx......",
    "...xosxgggxsox...x.", "...xosxgggxsox..xox", "....xxggggxxxxxosx.",
    ".....xggggxsxxxsx..", ".....xsxxxssxxx....", "......x...x........"
  ],
  [
    "...................", ".........xxxxx.....", "........xsoooox....", ".......xsooxoox....",
    ".......xsssoosxxxx.", ".......xssxsosossx.", ".......xssxsosxxx..", ".......xssxssx.....",
    ".......xssxxx......", ".x.....xsgggnx.....", "xox..xxgggnxox.....", ".xoxxsxggggxox.....",
    "..xsssxggggxxx.....", "...xxxsggsx........", ".....xsxxsx........",
    ".....xoxxox........", "......x..x.........", "..................."
  ]
];
function sprite(g,x,y,dir,hero,s=1,stride=0,weapon=0,dead=false) {
  const shape=hero?SHIBA:DACH;
  const [dx,dy]=DIR[dir];
  box(g,x-8*s,y+6*s,16*s,4*s,"#12182b70");
  if(dead) {
    g.save();
    g.translate(Math.round(x),Math.round(y));
    g.rotate(Math.PI/2);
    pixelSprite(g,shape[2],DOG_INK,-9*s,-9*s,s);
    g.restore();
    return;
  }
  y+=stride;
  const drawGun=()=>{
    const len=(weapon===0?8:weapon===1?11:13)*s;
    const gx=x+dx*5*s+(dy?5*s:0), gy=y+dy*4*s+(dx?3*s:0);
    const ex=gx+dx*len, ey=gy+dy*len;
    box(g,Math.min(gx,ex)-s,Math.min(gy,ey)-s,dx?len+3*s:4*s,dy?len+3*s:4*s,"#0b1425");
    box(g,Math.min(gx,ex),Math.min(gy,ey),dx?len+s:2*s,dy?len+s:2*s,"#58758c");
    box(g,ex,ey,2*s,2*s,weapon===2?"#f6994e":"#a2b9bc");
  };
  if(weapon!==null&&dir===3)drawGun();
  pixelSprite(g,shape[dir===1?0:dir===3?1:2],DOG_INK,x-9*s,y-9*s,s,dir===2);
  if(weapon!==null&&dir!==3)drawGun();
}
const RESIDENT_INK = {
  x:"#252225", f:"#777772", g:"#9e9d8c", l:"#bfb9a0", w:"#dfd7af",
  b:"#b69863", y:"#edd7a0", s:"#c3826c"
};
const RESIDENT = [
  ".......................", "..........xxxxx........", "........xxwwwwwxx......",
  ".......xglwwwwlwwx.....", "......xfllwwwwwwlwx....", "......xglwwlxxxxxxxx...",
  ".....xfglwxxbyyyybyx...", ".....xfglwxbyxyyyxxbx..", ".....xgllwxbyxxyxxx yx.".replace(" ","b"),
  "....xfgllwxyyybyyybyx..", "....xfgllwxbsyybxysyyx.",
  "...xfggllwxbyxxxyxxyx..", "...xfglglwwxbbyxxyxx...", "..xfgglglwwgxyyxbxx....",
  "..xfglwlgwwgllxxxxlx...", "..xfgllwglwwfglwwgllx..", "..xfgllwlglwwfgwwllgx..",
  ".xfgglwwlgllwwggwlgllx.", ".xfglwwwlfgllwwgwflglx.", ".xfgllwlgfglwwlgwflgllx",
  "xfgllwwlgfglwwlgwllgllx", "xfgllwwglfglwwlgwllgllx", ".xfglwwglfgllwlgwllglx.",
  "..xgllwglfgllwlgwllxx..", "...xxxxglfglwwlgllx....", ".......xxxglwwlgxx.....",
  "..........xxxxxx......."
];
function residentArt(g,npc){
  box(g,npc.x-22,npc.y+10,45,7,"#2d2526aa");
  pixelSprite(g,RESIDENT,RESIDENT_INK,npc.x-23,npc.y-36,2);
}
function decorateHouse(g) {
  box(g,232,85,113,102,"#48302d");
  box(g,234,86,109,98,"#56443f");
  box(g,237,89,103,92,"#a97654");
  box(g,239,91,99,88,"#6b4841");
  box(g,244,96,89,77,"#714e46");
  for(let i=0;i<14;i++){
    box(g,237+i*7,89,3,2,"#ce9e71");
    box(g,237+i*7,179,3,2,"#ce9e71");
  }
  for(const [x,y] of [[251,107],[323,107],[251,166],[323,166]]){
    box(g,x-2,y-2,5,5,"#946949");
    box(g,x,y,1,1,"#e3b57d");
  }
  box(g,42,40,76,38,"#3a3430");
  box(g,44,42,72,29,"#6b5843");
  box(g,49,45,52,22,"#52604d");
  box(g,99,45,12,22,"#8a8064");
  box(g,100,47,10,19,"#a09579");
  box(g,49,67,62,2,"#384337");
  box(g,108,149,20,20,"#3e2e26");
  box(g,101,142,37,29,"#875e3c");
  box(g,103,143,33,24,"#a67a4d");
  box(g,105,145,29,1,"#ca9766");
  box(g,121,151,6,6,"#d1b890");
  box(g,122,152,4,4,"#684b3b");
  box(g,242,42,76,14,"#574032");
  box(g,244,44,72,9,"#a77d54");
  for(const [x,color] of [[249,"#787f68"],[256,"#987256"],[261,"#c4a265"],[276,"#855b52"],[286,"#708277"],[296,"#957f64"]]){
    box(g,x,42,4,8,color);
    box(g,x,43,4,1,"#d7c095");
  }
  box(g,405,102,31,34,"#47332f");
  box(g,409,104,23,26,"#554139");
  box(g,411,106,19,21,"#5b635e");
  box(g,414,109,13,13,"#2d3a36");
  box(g,417,112,7,5,"#d29b56");
  box(g,228,203,42,12,"#695040");
  box(g,248,200,9,10,"#b48352");
  box(g,248,200,9,2,"#e7b874");
}
function barrelArt(g,x,y,s=1) {
  box(g,x-5*s,y-6*s,10*s,13*s,"#241c2a");
  box(g,x-4*s,y-6*s,8*s,3*s,"#da8455");
  box(g,x-4*s,y-3*s,8*s,9*s,"#a94346");
  box(g,x-3*s,y-3*s,2*s,8*s,"#cd5f49");
  box(g,x-4*s,y+1*s,8*s,2*s,"#e1aa69");
}
const LETTERS = {
  B:["1111100","1100010","1100010","1111100","1100010","1100010","1111100"],
  L:["1100000","1100000","1100000","1100000","1100000","1100000","1111110"],
  U:["1100010","1100010","1100010","1100010","1100010","1100010","0111100"],
  E:["1111110","1100000","1100000","1111100","1100000","1100000","1111110"],
  G:["0111110","1100000","1100000","1101110","1100010","1100010","0111110"],
  A:["0111100","1100110","1100110","1111110","1100110","1100110","1100110"],
  M:["1100110","1111110","1101110","1100110","1100110","1100110","1100110"]
};
function titleArt(){
  const g=$("title").getContext("2d");
  const parts=[["BLUE",3,2],["GAME",24,19]];
  const drawLetters=(color,dx,dy,outline=false)=>{
    for(const [word,left,top] of parts){
      [...word].forEach((letter,i)=>{
        LETTERS[letter].forEach((row,j)=>[...row].forEach((p,k)=>{
          if(p==="0")return;
          const x=left+i*20+k*3+Math.floor((6-j)/2), y=top+j*2;
          box(g,x+dx,y+dy,outline?5:3,outline?4:2,color(j,word));
        }));
      });
    }
  };
  drawLetters(()=>"#0c1220",1,3,true);
  drawLetters(()=>"#2b4770",-1,1,true);
  drawLetters(j=>j<=2?"#f2df9e":j<=4?"#dec17c":"#c89e59",0,0);
  box(g,27,36,81,1,"#d1a96a");
  box(g,26,38,78,1,"#374c62");
}
function noise(x,y) {
  return ((Math.imul(x+431,374761393)^Math.imul(y+31,668265263))>>>0)%997/997;
}
function posterArt() {
  const g=$("art").getContext("2d");
  box(g,0,0,320,184,"#1b2533");
  for(let y=0;y<184;y+=2)for(let x=0;x<320;x+=2){
    const n=noise(x,y);
    if(n>.7)box(g,x,y,1,1,x>150?"#2d3741":"#25303b");
    else if(n<.08)box(g,x,y,1,1,"#151e29");
  }
  // Pavement, the loading dock and its cast shadow.
  poly(g,[[169,69],[308,56],[320,73],[320,184],[97,184]],"#3a413e");
  poly(g,[[215,69],[308,57],[320,74],[320,110],[175,128]],"#2c3537");
  for(let y=81;y<184;y+=9){
    const left=165-(y-81)*.63;
    box(g,left,y,320-left,1,"#2c3536");
    for(let x=Math.ceil(left/16)*16;x<320;x+=16){
      const offset=(y%2)*8;
      if(x+offset>=320)continue;
      box(g,x+offset,y,1,9,"#313737");
      if(noise(x,y)>.4)box(g,x+offset+3,y+3,4,1,"#4c4d43");
    }
  }
  for(const [x,y,w] of [[152,151,23],[275,148,19],[285,176,26],[183,176,31],[207,112,17]]){
    box(g,x,y,w,1,"#615c48");
    box(g,x+5,y+1,w-7,1,"#505044");
  }
  poly(g,[[186,24],[319,24],[319,72],[167,87],[167,37]],"#4c514d");
  poly(g,[[166,32],[184,21],[320,18],[320,27],[186,31],[166,42]],"#252d34");
  poly(g,[[167,38],[185,30],[185,78],[167,87]],"#343e40");
  for(let y=34;y<74;y+=7){
    const end=319-(y>65?(y-65)*4:0);
    box(g,186,y,end-186,1,"#343c3e");
    box(g,186,y+1,end-186,1,"#626358");
    for(let x=186+(y%2)*7;x<end;x+=14)box(g,x,y,1,6,"#343c3e");
  }
  box(g,213,34,63,45,"#272f36");
  box(g,216,36,57,43,"#181f2a");
  box(g,220,38,49,39,"#4e585a");
  for(let y=40;y<75;y+=5){
    box(g,221,y,47,1,"#333e46");
    box(g,221,y+1,47,1,"#68716c");
  }
  box(g,218,76,53,3,"#a18e62");
  box(g,219,33,51,2,"#838174");
  box(g,238,30,11,3,"#c7aa67");
  box(g,240,31,7,1,"#f1cb83");
  box(g,278,37,4,39,"#202a33");
  box(g,279,37,1,36,"#9f774b");
  box(g,289,38,14,9,"#a79765");
  box(g,290,39,12,7,"#655c46");
  for(let x=292;x<301;x+=3)box(g,x,41,1,3,"#d9b866");
  for(const [x,y] of [[291,79],[301,85],[278,88],[192,91],[306,154],[168,161]])barrelArt(g,x,y);
  poly(g,[[207,78],[266,78],[290,153],[165,163]],"#ada17720");
  poly(g,[[214,83],[262,83],[271,141],[179,150]],"#c0ad7b13");
  // The crude silhouettes are enlarged versions of the game sprites.
  sprite(g,285,112,2,false,2,0,1);
  sprite(g,284,159,2,false,2);
  sprite(g,167,119,0,false,2,0,0,true);
  sprite(g,230,124,1,true,3,0,1);
  const flash=[[242,167],[247,164],[251,168],[249,170],[251,174],[246,172],[242,175]];
  poly(g,flash,"#e69950");
  box(g,244,167,5,3,"#eed68d");
  for(const [x,y,w] of [[252,176,3],[255,179,2],[178,136,3],[190,140,4],[199,142,2],[270,97,2]]){
    box(g,x,y,w,1,"#d29755");
  }
  poly(g,[[0,169],[99,169],[115,184],[0,184]],"#222c35");
  box(g,0,169,99,1,"#39454a");
  box(g,0,180,320,4,"#151c25");
  for(let x=0;x<320;x+=8)if(noise(x,181)>.35)box(g,x,181,4,1,"#21292e");
}
let world, mode="menu", level=0, selected=0, action, frameTime=0;
let mouse=null, pointerHeld=false, sound=true, audio;
let stickPointer=null, touchVector=null, firePointer=null;
const keys=new Set();
let saved={};
try {
  const data = JSON.parse((window.BLUE_GAME_STORAGE ?? localStorage).getItem("blue-game-progress"));
  if (data && typeof data === "object" && !Array.isArray(data)) saved = data;
} catch {}
const directions={KeyD:0,ArrowRight:0,KeyS:1,ArrowDown:1,KeyA:2,ArrowLeft:2,KeyW:3,ArrowUp:3};
const weaponButtons=[...$("weapons").querySelectorAll("button")];
const levelButtons=[];
const weaponMeters = weaponButtons.map(button => button.querySelector("i"));
const dodgeButton = $("touch-dodge");
const deepestClear = () => MAPS.reduce((last, _, i) => Number.isFinite(saved[i]) ? i + 1 : last, 0);
const weaponAvailable = (index, progress = deepestClear()) => progress >= weaponRequirements[index];
function selectWeapon(index) {
  if (mode !== "play" || world.resident || !weaponAvailable(index)) return;
  selected = index;
  syncHud();
}
function movement() {
  if (touchVector) return touchVector;
  const x = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const y = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const size = Math.hypot(x, y) || 1;
  return [x / size, y / size];
}
function dodge() {
  if (mode !== "play" || world.resident || world.dodgeCooldown > 0) return;
  const [x,y] = movement();
  world.dodgeVector = x || y ? [x,y] : DIR[world.player.dir];
  world.dodgeTime = .16;
  world.dodgeCooldown = .85;
  dodgeButton.disabled = true;
}
const length=(x,y)=>Math.hypot(x,y);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const facing=(x,y)=>Math.abs(x)>Math.abs(y)?(x>0?0:2):(y>0?1:3);
const cell=(x,y)=>Math.floor(y/T)*COLS+Math.floor(x/T);
const pos=(x,y)=>({x:x*T+T/2,y:y*T+T/2});
function eachTile([x,y,w,h],fn) {
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)fn(i,j);
}
function wallAt(x,y) {
  return x<0 || y<0 || x>=W || y>=H || world.grid[cell(x,y)]!==0;
}
function collision(x,y,r=5) {
  return wallAt(x-r,y-r)||wallAt(x+r,y-r)||wallAt(x-r,y+r)||wallAt(x+r,y+r);
}
function ray(x,y,angle,max,withBarrels=true) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  for(let d=3;d<max;d+=3){
    const px=x+d*dx,py=y+d*dy;
    if(wallAt(px,py) || (withBarrels && world.barrels.some(b=>b.live&&length(px-b.x,py-b.y)<6)))return d;
  }
  return max;
}
function visible(source,target,withBarrels=true) {
  const dx=target.x-source.x,dy=target.y-source.y,d=length(dx,dy);
  return ray(source.x,source.y,Math.atan2(dy,dx),d,withBarrels)>=d;
}
function pathTo(x,y,target) {
  const start=cell(x,y), end=cell(target.x,target.y);
  if(start===end)return target;
  const previous=new Int16Array(COLS*ROWS).fill(-1);
  const queue=[start];
  previous[start]=start;
  for(let i=0;i<queue.length;i++){
    const current=queue[i];
    if(current===end){
      let step=end;
      while(previous[step]!==start)step=previous[step];
      return pos(step%COLS,Math.floor(step/COLS));
    }
    for(const delta of [1,-1,COLS,-COLS]){
      const n=current+delta;
      if(world.grid[n]===0&&previous[n]===-1){
        previous[n]=current;
        queue.push(n);
      }
    }
  }
  return null;
}
function createMap(def) {
  const backdrop=document.createElement("canvas");
  backdrop.width=W; backdrop.height=H;
  const g=backdrop.getContext("2d");
  const [tile,lit,dark,rim,edge,orange]=COLORS[def.palette];
  box(g,0,0,W,H,"#292e31");
  eachTile([0,0,COLS,ROWS],(x,y)=>{
    const xx=x*T,yy=y*T,n=noise(x,y);
    const checkered=def.palette===3&&(x+y)%2===0;
    box(g,xx,yy,19,19,checkered||n<.17?dark:n>.62?lit:tile);
    box(g,xx,yy,19,1,rim+"66");
    box(g,xx,yy+1,1,18,rim+"44");
    for(let i=0;i<6;i++){
      const dx=2+Math.floor(noise(x+i,y*7)*14);
      const dy=2+Math.floor(noise(x*6,y+i)*15);
      box(g,xx+dx,yy+dy,i%3+1,1,i%2?rim+"38":"#292a2b44");
    }
    if(n>.96){
      box(g,xx+9,yy+9,4,1,dark);
      box(g,xx+12,yy+10,1,4,dark);
      box(g,xx+12,yy+13,5,1,dark);
    }
    if(def.palette===5&&(y===3||y===8))box(g,xx,yy+16,16,1,"#b19b5566");
  });
  const sign=pos(...def.start);
  const end=pos(...def.exit);
  for(const [x,y] of [[sign.x,sign.y],[end.x,end.y]]){
    box(g,x-10,y-10,20,20,"#2b2e2f");
    box(g,x-8,y-8,16,16,dark);
    for(let i=0;i<4;i++){
      box(g,x-8+i*4,y-8,2,2,orange);
      box(g,x-8+i*4,y+6,2,2,orange);
    }
  }
  def.walls.concat([[0,0,COLS,1],[0,ROWS-1,COLS,1],[0,1,1,ROWS-2],[COLS-1,1,1,ROWS-2]]).forEach(([x,y,w,h])=>{
    const xx=x*T,yy=y*T,ww=w*T,hh=h*T;
    box(g,xx+3,yy+5,ww,hh,"#191b20a8");
    box(g,xx,yy,ww,hh,"#25292b");
    box(g,xx+1,yy+1,ww-2,hh-5,rim);
    box(g,xx+2,yy+2,ww-4,2,edge);
    box(g,xx+2,yy+hh-7,ww-4,1,dark);
    box(g,xx+2,yy+hh-5,ww-4,2,rim);
    for(let j=7;j<hh-8;j+=6){
      box(g,xx+2,yy+j,ww-4,1,dark+"9d");
      for(let i=6+(j%4)*2;i<ww-2;i+=13)box(g,xx+i,yy+j+1,1,4,dark+"ad");
    }
  });
  for(const [x,y,w,h] of def.props){
    const xx=x*T,yy=y*T,ww=w*T,hh=h*T;
    box(g,xx+3,yy+6,ww-1,hh-2,"#222624ad");
    box(g,xx+1,yy+1,ww-2,hh-2,"#282b2a");
    box(g,xx+2,yy+2,ww-4,hh-6,rim);
    box(g,xx+4,yy+4,ww-8,hh-10,dark);
    const metal=def.palette===1||def.palette===2||def.palette===5;
    for(let i=5;i<ww-12;i+=15){
      const size=Math.min(13,ww-i-5);
      box(g,xx+i,yy+5,size,hh-11,metal?"#4d5757":"#61523d");
      box(g,xx+i,yy+5,size,1,metal?edge:"#92734f");
      box(g,xx+i+size-3,yy+6,2,1,orange);
      if(metal)box(g,xx+i+3,yy+hh-9,size-5,1,"#2c3435");
      else box(g,xx+i+3,yy+hh-10,size-5,2,"#3d362e");
    }
    box(g,xx+4,yy+hh-5,ww-8,1,edge);
  }
  if(def.resident)decorateHouse(g);
  return backdrop;
}
function resetStick() {
  stickPointer=null;
  touchVector=null;
  $("stick-knob").style.transform="";
}
function resetInput() {
  keys.clear();
  pointerHeld=false;
  firePointer=null;
  resetStick();
}
function loadLevel(index) {
  level=index;
  loadScene(MAPS[index]);
}
function loadScene(def) {
  const inHouse=!!def.resident;
  selected=0;
  mode="play";
  resetInput();
  mouse=null;
  const grid=new Uint8Array(COLS*ROWS);
  const solid=[...def.walls,...def.props,[0,0,COLS,1],[0,ROWS-1,COLS,1],[0,1,1,ROWS-2],[COLS-1,1,1,ROWS-2]];
  solid.forEach(shape=>eachTile(shape,(x,y)=>grid[y*COLS+x]=1));
  world={
    dodgeTime:0, dodgeCooldown:0, dodgeVector:[0,0],
    grid, def, backdrop:createMap(def), exit:pos(...def.exit), resident:inHouse?pos(...def.resident):null, time:0, cooldown:0, flash:0, shake:0, hurt:0,
    player:{...pos(...def.start),dir:3,hp:3,walk:0},
    enemies:def.dogs.map(([x,y,dir],i)=>({...pos(x,y), home:pos(x,y), dir, hp:i%4===3&&level>=2?2:1, phase:i*.9, shot:.5+i%3*.16, search:0, retry:0, watch:1.05+i*.13, walk:0})),
    barrels:def.barrels.map(([x,y])=>({...pos(x,y),live:true})),
    bullets:[], explosions:[], particles:[],
    left:def.dogs.length, cleared:false, notice:!inHouse&&level===0?4.8:0
  };
  $("overlay").hidden=true;
  $("home").hidden=true;
  $("game").hidden=false;
  document.body.classList.add("playing");
  document.body.classList.toggle("in-house",inHouse);
  $("level-no").hidden=inHouse;
  $("weapons").hidden=inHouse;
  $("health").hidden=inHouse;
  $("level-no").textContent=String(level+1).padStart(2,"0")+"/"+MAPS.length;
  $("level-name").textContent=def.name;
  $("touch-action").textContent=inHouse?"Действие":"Огонь";
  dodgeButton.hidden=inHouse;
  dodgeButton.disabled=false;
  $("notice").innerHTML=world.notice?"<span>Стены закрывают обзор. Красные бочки взрываются.</span>":"";
  arena.setAttribute("aria-label",inHouse?"Дом. Подойди к Снюсоеду и нажми E, чтобы поговорить.":"Вид сверху. WASD или стрелки — движение, мышь или пробел — огонь.");
  if(inHouse)updateHousePrompt();
  else syncHud();
  arena.focus();
  render();
}
function syncHud(){
  $("objective").textContent=world.cleared?"К выходу":"Такс осталось: "+world.left;
  $("health").textContent="♥".repeat(world.player.hp)+"♡".repeat(3-world.player.hp);
  $("health").setAttribute("aria-label","Здоровье: "+world.player.hp+" из 3");
  const progress = deepestClear();
  weaponButtons.forEach((button, i) => {
    const unlocked = weaponAvailable(i, progress);
    button.disabled = !unlocked;
    button.setAttribute("aria-pressed", String(unlocked && i === selected));
    button.querySelector("span").textContent = unlocked ? weaponNames[i] : `${weaponNames[i]} · после ${weaponRequirements[i]}`;
    button.title = unlocked ? weaponNames[i] : `${weaponNames[i]} откроется после уровня ${weaponRequirements[i]}`;
  });
}
function houseTarget() {
  const p=world.player;
  if(length(p.x-world.resident.x,p.y-world.resident.y)<37&&visible(p,world.resident))return "resident";
  if(length(p.x-world.exit.x,p.y-world.exit.y)<15)return "exit";
  return "";
}
function updateHousePrompt() {
  const target=houseTarget();
  const prompt=target==="resident"?"E — поговорить":target==="exit"?"E — выйти в меню":"Подойди к Снюсоеду";
  if($("objective").textContent!==prompt){
    $("objective").textContent=prompt;
    $("touch-action").textContent=target==="resident"?"Поговорить":target==="exit"?"Выйти":"Действие";
  }
}
function houseAction() {
  const target=houseTarget();
  if(target==="resident"){
    showOverlay("dialogue","Снюсоед","Заходи, Сила. Тут можно передохнуть. Таксы остались за дверью.","Закрыть",resumeScene);
  } else if(target==="exit")showMenu();
}
function sfx(kind){
  if(!sound||!window.AudioContext)return;
  try {
    audio ||= new AudioContext();
    if(audio.state==="suspended")audio.resume().catch(()=>{});
    const t=audio.currentTime;
    const osc=audio.createOscillator(), gain=audio.createGain();
    const settings={
      fire:[130,52,.065,.045,"square"], shotgun:[91,29,.11,.06,"sawtooth"],
      launch:[230,90,.16,.075,"triangle"], blast:[64,22,.34,.12,"sawtooth"],
      enemy:[310,108,.07,.02,"square"], hurt:[166,68,.22,.07,"square"],
      clear:[370,730,.28,.05,"triangle"], win:[420,870,.44,.06,"triangle"]
    };
    const [high,low,life,volume,type]=settings[kind];
    osc.type=type;
    osc.frequency.setValueAtTime(high,t);
    osc.frequency.exponentialRampToValueAtTime(low,t+life);
    gain.gain.setValueAtTime(volume,t);
    gain.gain.exponentialRampToValueAtTime(.001,t+life);
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(t); osc.stop(t+life);
  } catch {}
}
function shotAngle(p) {
  if (mouse && length(mouse.x-p.x, mouse.y-p.y) > 4) return Math.atan2(mouse.y-p.y, mouse.x-p.x);
  const base=p.dir*Math.PI/2;
  const limit=(selected===0?50:30)*Math.PI/180;
  let best=null, closest=Infinity;
  for(const e of world.enemies){
    if(e.hp<=0)continue;
    const angle=Math.atan2(e.y-p.y,e.x-p.x),diff=angleDiff(angle,base),d=length(e.x-p.x,e.y-p.y);
    const better=best===null||Math.abs(diff)<Math.abs(best)||(Math.abs(diff)===Math.abs(best)&&d<closest);
    if(Math.abs(diff)<=limit && d<=GUNS[selected].range+(selected===2?24:0) && better && visible(p,e)){
      best=diff; closest=d;
    }
  }
  if(best===null)return base;
  if(selected===0)return base+best;
  const cap=4*Math.PI/180*(1-Math.abs(best)/limit);
  return base+clamp(best,-cap,cap);
}
function alertEnemy(e,target){
  e.target={x:target.x,y:target.y};
  e.search=3.1;
}
function fire(){
  const p=world.player, gun=GUNS[selected], a=shotAngle(p);
  p.dir=facing(Math.cos(a),Math.sin(a));
  world.cooldown=gun.delay;
  world.cooldownMax=gun.delay;
  world.flash=.055;
  world.flashAngle=a;
  for(const offset of gun.spread)world.bullets.push({
    x:p.x,y:p.y,dir:a+offset, range:gun.range,speed:gun.speed,damage:gun.damage,
    grenade:selected===2, enemy:false
  });
  for(const e of world.enemies)if(e.hp>0 && length(e.x-p.x,e.y-p.y)<(visible(e,p,false)?110:50))alertEnemy(e,p);
  sfx(["fire","shotgun","launch"][selected]);
}
function particleBurst(x,y,colors,n,power){
  for(let i=0;i<n;i++){
    const a=Math.random()*TAU,d=power*(.35+Math.random()*.65);
    world.particles.push({x,y,vx:Math.cos(a)*d,vy:Math.sin(a)*d,life:.17+Math.random()*.46,color:colors[i%colors.length],size:1+i%3});
  }
}
function damageDog(e,amount){
  if(e.hp<=0)return;
  e.hp-=amount;
  e.hit=.12;
  particleBurst(e.x,e.y,["#dd765f","#ae494b","#ffb469"],e.hp<=0?13:5,34);
  if(e.hp<=0){
    world.left--;
    if(world.left===0){
      world.cleared=true;
      sfx("clear");
    }
    syncHud();
  } else alertEnemy(e,world.player);
}
function damagePlayer(){
  if(mode!=="play"||world.hurt>0||world.dodgeTime>0)return;
  world.player.hp--;
  world.hurt=.65;
  world.shake=.13;
  sfx("hurt");
  syncHud();
  if(world.player.hp===0)showOverlay("dead","Сила выбыла","Повтори уровень с начала.","Повторить",()=>loadLevel(level));
}
function explode(x,y,radius){
  const origin={x,y};
  world.explosions.push({x,y,radius,life:.40});
  world.shake=Math.max(world.shake,.17);
  particleBurst(x,y,["#ffbd68","#f97542","#ffd995","#ab5550","#5a434e"],40,126);
  sfx("blast");
  for(const e of world.enemies){
    if(e.hp<=0)continue;
    const d=length(e.x-x,e.y-y);
    if(d<radius&&visible(origin,e,false))damageDog(e,3);
    else if(d<radius*1.65)alertEnemy(e,origin);
  }
  const p=world.player;
  if(length(p.x-x,p.y-y)<radius*.72&&visible(origin,p,false))damagePlayer();
  for(const b of world.barrels){
    if(b.live && length(b.x-x,b.y-y)<radius && visible(origin,b,false)){
      b.live=false;
      explode(b.x,b.y,42);
    }
  }
}
function moveActor(a,dx,dy) {
  const oldX=a.x,oldY=a.y;
  const blocked=(x,y)=>collision(x,y)||(world.resident&&length(x-world.resident.x,y-world.resident.y)<19);
  if(!blocked(a.x+dx,a.y))a.x+=dx;
  if(!blocked(a.x,a.y+dy))a.y+=dy;
  const d=length(a.x-oldX,a.y-oldY);
  if(d>.001)a.walk+=d;
  return d;
}
function enemyTick(e,dt){
  if(e.hp<=0)return;
  e.hit=Math.max(0,(e.hit||0)-dt);
  const p=world.player, dx=p.x-e.x,dy=p.y-e.y,d=length(dx,dy),a=Math.atan2(dy,dx);
  const seen=d<101+level*3&&Math.abs(angleDiff(a,e.dir*Math.PI/2))<.64&&visible(e,p);
  if(seen)alertEnemy(e,p);
  else e.search-=dt;
  e.shot-=dt;
  if (!seen) e.warning = 0;
  else if (e.warning > 0) {
    e.warning -= dt;
    if (e.warning <= 0) {
      const aim = e.aim + (Math.random() - .5) * .10;
      world.bullets.push({x:e.x,y:e.y,dir:aim,range:150,speed:134+level*4,enemy:true});
      e.shot=1.16+Math.random()*.39-level*.027;
      sfx("enemy");
    }
  } else if (e.shot <= 0 && world.time > .7) {
    e.warning = .26;
    e.aim = a;
  }
  if (e.warning > 0 || seen && d < 74) return;
  if(e.search>0){
    e.retry-=dt;
    if(e.retry<=0){
      e.step=visible(e,e.target,false)?e.target:pathTo(e.x,e.y,e.target);
      e.retry=.19;
    }
  } else {
    e.watch-=dt;
    if(e.watch<=0){
      e.dir=(e.dir+1)%4;
      e.watch=1.25+(e.phase%1)*.52;
      const [vx,vy]=DIR[e.dir];
      const next={x:e.x+vx*22,y:e.y+vy*22};
      e.step=length(next.x-e.home.x,next.y-e.home.y)<50&&visible(e,next,false)?next:null;
    }
  }
  if(!e.step)return;
  const vx=e.step.x-e.x,vy=e.step.y-e.y,dist=length(vx,vy);
  if(dist<2){e.step=null;return;}
  e.dir=facing(vx,vy);
  const speed=(e.search>0?51+level*2:22)*dt;
  moveActor(e,vx/dist*speed,vy/dist*speed);
}
function bulletTick(b,dt){
  const d=Math.min(b.range,b.speed*dt),steps=Math.max(1,Math.ceil(d/2.5));
  const dx=Math.cos(b.dir)*d/steps,dy=Math.sin(b.dir)*d/steps;
  for(let i=0;i<steps;i++){
    const nextX=b.x+dx,nextY=b.y+dy;
    if(wallAt(nextX,nextY)){
      if(b.grenade)explode(b.x,b.y,58);
      else particleBurst(b.x,b.y,["#e57c51","#f8dc9c"],4,23);
      return false;
    }
    b.x=nextX; b.y=nextY;
    const barrel=world.barrels.find(v=>v.live&&length(b.x-v.x,b.y-v.y)<6);
    if(barrel){
      barrel.live=false;
      explode(barrel.x,barrel.y,42);
      if(b.grenade)explode(b.x,b.y,58);
      return false;
    }
    if(b.enemy){
      if(length(b.x-world.player.x,b.y-world.player.y)<6){damagePlayer();return false;}
      continue;
    }
    const dog=world.enemies.find(v=>v.hp>0&&length(b.x-v.x,b.y-v.y)<7);
    if(dog){
      if(b.grenade)explode(b.x,b.y,58);
      else damageDog(dog,b.damage);
      return false;
    }
  }
  b.range-=d;
  if(b.range>.001)return true;
  if(b.grenade)explode(b.x,b.y,58);
  return false;
}
function finishLevel() {
  window.BLUE_AURA?.claim('level:'+level,1);
  const time=Math.round(world.time*10)/10;
  const before = deepestClear();
  saved[level]=Math.min(Number.isFinite(saved[level]) ? saved[level] : Infinity,time);
  const after = deepestClear();
  const newWeapons = weaponNames.filter((_, i) => weaponAvailable(i, after) && !weaponAvailable(i, before));
  try {(window.BLUE_GAME_STORAGE??localStorage).setItem("blue-game-progress",JSON.stringify(saved));} catch {}
  updateLevelButtons();
  sfx("win");
  if(level===MAPS.length-1){
    const complete=Object.keys(saved).filter(k=>Number.isFinite(saved[k])&&MAPS[k]).length;
    showOverlay("won","Последний этаж чист",`Пройдено уровней: ${complete} из ${MAPS.length}.`,"Выбрать уровень",()=>showMenu(true));
  } else {
    showOverlay("cleared","Уровень пройден",`Время: ${time.toFixed(1)} сек.${newWeapons.length ? ` · Открыто оружие: ${newWeapons.join(", ")}` : ""}`,"Следующий уровень",()=>loadLevel(level+1));
  }
}
function tick(dt){
  world.time+=dt;
  world.cooldown=Math.max(0,world.cooldown-dt);
  world.flash=Math.max(0,world.flash-dt);
  world.hurt=Math.max(0,world.hurt-dt);
  world.shake=Math.max(0,world.shake-dt);
  const p=world.player;
  if (world.dodgeCooldown > 0) {
    world.dodgeCooldown = Math.max(0, world.dodgeCooldown - dt);
    if (world.dodgeCooldown === 0) dodgeButton.disabled = false;
  }
  const dashing = world.dodgeTime > 0;
  world.dodgeTime = Math.max(0, world.dodgeTime - dt);
  const [dx,dy] = dashing ? world.dodgeVector : movement();
  if (dx || dy) {
    const distance = (dashing ? 240 : 116) * dt;
    moveActor(p, dx * distance, dy * distance);
    p.dir = facing(dx,dy);
  }
  if(world.resident){
    updateHousePrompt();
    return;
  }
  if(pointerHeld&&mouse&&length(mouse.x-p.x,mouse.y-p.y)>4)p.dir=facing(mouse.x-p.x,mouse.y-p.y);
  if(!dashing&&(pointerHeld||firePointer!==null||keys.has("Space"))&&world.cooldown<=0)fire();
  for(const e of world.enemies)enemyTick(e,dt);
  world.bullets=world.bullets.filter(b=>mode==="play"&&bulletTick(b,dt));
  world.explosions=world.explosions.filter(e=>(e.life-=dt)>0);
  world.particles=world.particles.filter(v=>{
    v.x+=v.vx*dt; v.y+=v.vy*dt; v.vx*=.93;v.vy*=.93;
    return (v.life-=dt)>0;
  });
  if(world.notice>0&&(world.notice-=dt)<=0)$("notice").innerHTML="";
  if(mode==="play"&&world.cleared&&length(p.x-world.exit.x,p.y-world.exit.y)<12)finishLevel();
}

function render() {
  const g=ctx, p=world.player;
  g.setTransform(1,0,0,1,0,0);
  box(g,0,0,W,H,"#142039");
  if(world.shake>0&&mode==="play"&&!reducedMotion.matches){
    g.translate(Math.round(Math.sin(world.time*31)*world.shake*8),0);
  }
  g.drawImage(world.backdrop,0,0);
  const x=world.exit.x,y=world.exit.y;
  const exitOpen=world.cleared||world.resident;
  box(g,x-6,y-6,12,12,exitOpen?"#2d6e72":"#47384b");
  box(g,x-5,y-5,10,2,exitOpen?"#9df7cf":"#c47e68");
  box(g,x+3,y,2,2,world.cleared?"#fff0c7":"#e7ab78");
  if(world.cleared){
    const glow=Math.floor(world.time*5)%2;
    box(g,x-8,y+7,16,2,glow?"#89ebca":"#5f9a9b");
    poly(g,[[x-5,y-15],[x+5,y-15],[x,y-9]],"#a4f3d1");
  }
  if(world.resident){
    const npc=world.resident;
    if(p.y<npc.y)sprite(g,p.x,p.y,p.dir,true,1,Math.floor(p.walk/5)%2,null);
    residentArt(g,npc);
    if(p.y>=npc.y)sprite(g,p.x,p.y,p.dir,true,1,Math.floor(p.walk/5)%2,null);
    if(houseTarget()==="resident")box(g,npc.x-2,npc.y-43,5,3,"#f1d98c");
    return;
  }
  for(const e of world.enemies){
    if(e.hp<=0){
      box(g,e.x-10,e.y-5,21,10,"#733849");
      box(g,e.x+5,e.y-8,8,4,"#9f4d4a");
      sprite(g,e.x,e.y,e.dir,false,1,0,0,true);
      continue;
    }
    const a=e.dir*Math.PI/2, active=e.search>0, range=101+level*3;
    const points=[[e.x,e.y]];
    for(let i=0;i<=16;i++){
      const angle=a-.64+i*.08,d=ray(e.x,e.y,angle,range);
      points.push([Math.round(e.x+Math.cos(angle)*d),Math.round(e.y+Math.sin(angle)*d)]);
    }
    if (e.warning > 0) {
      const dx = Math.cos(e.aim), dy = Math.sin(e.aim);
      const reach = ray(e.x,e.y,e.aim,150);
      g.beginPath();g.moveTo(e.x,e.y);g.lineTo(e.x+dx*reach,e.y+dy*reach);
      g.strokeStyle="#ef987a9c";g.lineWidth=1;g.stroke();
    }
    poly(g,points,active?"#c998572a":"#bec38e19");
  }
  for(const b of world.barrels){
    if(b.live)barrelArt(g,b.x,b.y);
    else box(g,b.x-6,b.y-4,12,8,"#20263d");
  }
  [...world.enemies.filter(e=>e.hp>0),p].sort((a,b)=>a.y-b.y).forEach(e=>{
    const hero=e===p;
    const stride=Math.floor(e.walk/5)%2;
    if(!hero || world.hurt===0 || Math.ceil(world.hurt*17)%2){
      sprite(g,e.x,e.y,e.dir,hero,1,stride,hero?selected:0);
    }
    if(!hero && e.search>0)box(g,e.x-1,e.y-13,3,2,e.hit>0?"#ffeac4":"#ff8b6a");
  });
  if(world.flash>0){
    const x=p.x+Math.cos(world.flashAngle)*14,y=p.y+Math.sin(world.flashAngle)*14;
    box(g,x-3,y-3,7,7,"#ff9b4e");box(g,x-1,y-1,3,3,"#fff0ba");
  }
  for(const b of world.bullets){
    if(b.grenade){
      const offset=Math.sin(b.range/GUNS[2].range*Math.PI)*9;
      box(g,b.x-2,b.y,6,2,"#151d31");
      box(g,b.x-2,b.y-offset-2,5,4,"#fd985a");
      box(g,b.x-1,b.y-offset-2,2,2,"#fff1c1");
    } else {
      const fx=b.x-Math.cos(b.dir)*5, fy=b.y-Math.sin(b.dir)*5;
      g.strokeStyle=b.enemy?"#ff8c69":"#ffdc90";
      g.beginPath();g.moveTo(fx,fy);g.lineTo(b.x,b.y);g.stroke();
      box(g,b.x,b.y,2,2,"#fff2bf");
    }
  }
  for(const e of world.explosions){
    const age=1-e.life/.40;
    const r=Math.max(3,Math.floor(e.radius*(.15+age*.63)/3)*3);
    const bright=e.life>.24;
    const steps=[
      [0,-5],[1,-3],[3,-4],[3,-2],[5,-1],[4,1],[5,2],[2,3],
      [1,5],[-1,4],[-3,5],[-3,2],[-5,1],[-4,-1],[-5,-3],[-2,-3],[-2,-5]
    ];
    const draw=(size,color)=>poly(g,steps.map(([x,y])=>[
      e.x+Math.round(x*size/5),e.y+Math.round(y*size/5)
    ]),color);
    draw(r,bright?"#a3412d":"#302f2b68");
    draw(r*.76,bright?"#d47d37":"#7756437d");
    if(bright){
      draw(r*.52,"#eab15d");
      draw(r*.27,"#f6df9e");
    }
  }
  for(const v of world.particles)box(g,v.x,v.y,v.size,v.size,v.color);
  if (mouse && mode === "play") {
    box(g, mouse.x - 4, mouse.y, 9, 1, "#fff0c4");
    box(g, mouse.x, mouse.y - 4, 1, 9, "#fff0c4");
  }
  for (const [i, meter] of weaponMeters.entries()) {
    if (i !== selected && meter.style.transform === "scaleX(1)") continue;
    const remaining = i === selected ? world.cooldown / (world.cooldownMax || 1) : 0;
    const value = `scaleX(${Math.round((1-remaining)*40)/40})`;
    if (meter.style.transform !== value) meter.style.transform = value;
  }
}
function showOverlay(next,title,info,label,fn) {
  mode=next;
  resetInput();
  $("notice").innerHTML="";
  $("overlay-title").textContent=title;
  $("overlay-info").textContent=info;
  $("action").textContent=label;
  $("overlay").hidden=false;
  action=fn;
  $("action").focus();
}
function resumeScene(){
  mode="play";
  $("overlay").hidden=true;
  arena.focus();
}
function pause() {
  if(mode==="play")showOverlay("pause","Пауза",world.def.name,"Продолжить",resumeScene);
  else if(mode==="pause"||mode==="dialogue")action();
}
function showMenu(openLevels=false) {
  mode="menu";
  resetInput();
  mouse=null;
  document.body.classList.remove("playing","in-house");
  $("game").hidden=true;
  $("home").hidden=false;
  $("level-panel").hidden=!openLevels;
  $("chapters").setAttribute("aria-expanded",String(openLevels));
  if(openLevels)$("chapters").focus();
  else $("start").focus();
}
function recommendedLevel(){
  const next=MAPS.findIndex((_,i)=>!Number.isFinite(saved[i]));
  return Math.max(0,next);
}
function updateLevelButtons(){
  levelButtons.forEach((b,i)=>{
    const time=saved[i];
    b.lastChild.textContent=Number.isFinite(time)?`${MAPS[i].name} · ${time.toFixed(1)}с`:MAPS[i].name;
  });
  $("start").firstChild.textContent=recommendedLevel()>0?"Продолжить ":"Играть ";
}
function setupTouchControls(){
  const stick=$("stick");
  const knob=$("stick-knob");
  const button=$("touch-action");
  function aimStick(e){
    if(e.pointerId!==stickPointer)return;
    const rect=stick.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2;
    const y=e.clientY-rect.top-rect.height/2;
    const magnitude = length(x,y);
    const offset = Math.min(magnitude,rect.width*.23);
    touchVector = magnitude >= 7 ? [x/magnitude,y/magnitude] : null;
    const [dx,dy] = touchVector ?? [0,0];
    knob.style.transform=`translate(${dx*offset}px, ${dy*offset}px)`;
  }
  stick.addEventListener("pointerdown",e=>{
    if(mode!=="play"||stickPointer!==null||e.button!==0)return;
    e.preventDefault();
    mouse=null;
    stickPointer=e.pointerId;
    stick.setPointerCapture(e.pointerId);
    aimStick(e);
  });
  stick.addEventListener("pointermove",aimStick);
  for(const event of ["pointerup","pointercancel","lostpointercapture"]){
    stick.addEventListener(event,e=>{if(e.pointerId===stickPointer)resetStick();});
  }
  button.addEventListener("pointerdown",e=>{
    if(mode!=="play"||firePointer!==null||e.button!==0)return;
    e.preventDefault();
    if(world.resident){
      houseAction();
      return;
    }
    firePointer=e.pointerId;
    button.setPointerCapture(e.pointerId);
    mouse=null;
    if(touchVector)world.player.dir=facing(...touchVector);
    if(world.cooldown<=0&&world.dodgeTime===0)fire();
  });
  for(const event of ["pointerup","pointercancel","lostpointercapture"]){
    button.addEventListener(event,e=>{if(e.pointerId===firePointer)firePointer=null;});
  }
  dodgeButton.addEventListener("click",dodge);
  button.addEventListener("click",e=>{
    if(mode!=="play"||e.detail!==0)return;
    if(world.resident)houseAction();
    else if(world.cooldown<=0&&world.dodgeTime===0)fire();
  });
}
function setup(){
  titleArt(); posterArt();
  MAPS.forEach((map,i)=>{
    const b=document.createElement("button"),num=document.createElement("span");
    num.textContent=String(i+1).padStart(2,"0");
    b.append(num,document.createTextNode(map.name));
    b.onclick=()=>loadLevel(i);
    $("level-list").append(b);
    levelButtons.push(b);
  });
  updateLevelButtons();
  arena.tabIndex=0;
  $("start").onclick=()=>loadLevel(recommendedLevel());
  $("enter-house").onclick=()=>loadScene(HOUSE);
  setupTouchControls();
  $("chapters").setAttribute("aria-controls","level-panel");
  $("chapters").setAttribute("aria-expanded","false");
  $("chapters").onclick=()=>{
    $("level-panel").hidden=!$("level-panel").hidden;
    $("chapters").setAttribute("aria-expanded",String(!$("level-panel").hidden));
  };
  $("brand").onclick=()=>showMenu();
  $("quit").onclick=()=>showMenu();
  $("pause").onclick=pause;
  $("action").onclick=()=>action();
  $("sound").onclick=()=>{
    sound=!sound;
    $("sound").setAttribute("aria-pressed",String(sound));
    if(sound)sfx("clear");
  };
  weaponButtons.forEach((b,i)=>b.onclick=()=>{
    selectWeapon(i);
    if(mode==="play")arena.focus();
  });
  function trackMouse(e){
    if(e.pointerType==="touch")return;
    const rect=arena.getBoundingClientRect();
    mouse={x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height};
  }
  arena.addEventListener("pointermove",trackMouse);
  arena.addEventListener("pointerdown",e=>{
    if(mode!=="play"||world.resident||e.pointerType==="touch"||e.button!==0)return;
    e.preventDefault();
    trackMouse(e);
    pointerHeld=true;
    arena.focus();
    if(world.cooldown<=0&&world.dodgeTime===0){
      const p=world.player;
      if(length(mouse.x-p.x,mouse.y-p.y)>4)p.dir=facing(mouse.x-p.x,mouse.y-p.y);
      fire();
    }
  });
  arena.addEventListener("pointerleave",()=>{mouse=null;pointerHeld=false;});
  window.addEventListener("pointerup",()=>pointerHeld=false);
  window.addEventListener("pointercancel",()=>pointerHeld=false);
  window.addEventListener("blur",()=>{resetInput();if(mode==="play")pause();});
  document.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.code;
    if(k==="Enter"&&!e.repeat&&mode==="menu"&&(e.target===document.body||e.target===arena)){
      e.preventDefault();loadLevel(recommendedLevel());return;
    }
    if(k==="Escape"&&["play","pause","dialogue"].includes(mode)){
      e.preventDefault();if(!e.repeat)pause();return;
    }
    if(k==="KeyR"&&["play","pause","dead"].includes(mode)){
      e.preventDefault();
      if(!e.repeat){
        if(world.resident)loadScene(HOUSE);
        else loadLevel(level);
      }
      return;
    }
    if(mode!=="play")return;
    if(k==="KeyE"&&world.resident){
      e.preventDefault();
      if(!e.repeat)houseAction();
      return;
    }
    if ((k === "ShiftLeft" || k === "ShiftRight") && !world.resident) {
      if (!e.repeat) dodge();
      return;
    }
    if (k === "Space" && e.target instanceof Element && e.target.closest("button,a,input")) return;
    if(k in directions||(k==="Space"&&!world.resident)){
      e.preventDefault();
      keys.add(k);
    }
    if(!world.resident&&/^Digit[1-3]$/.test(k)){
      selectWeapon(Number(k.at(-1))-1);
    }
  });
  document.addEventListener("keyup",e=>keys.delete(e.code));
}
function frame(t) {
  const dt=Math.min(.034,(t-frameTime)/1000);
  frameTime=t;
  if(mode==="play"){tick(dt);render();}
  requestAnimationFrame(frame);
}
setup();
requestAnimationFrame(frame);
