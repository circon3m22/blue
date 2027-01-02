"use strict";

const $ = id => document.getElementById(id);
const arena = $("arena");
const ctx = arena.getContext("2d");
const T = 20, BASE_COLS = 24, BASE_ROWS = 14;
const STEALTH_LEVELS = 3;
const KNIFE = 3;
const KNIFE_RANGE = 24;
const HALF_CONE = .64;
let frameView = {x:0,y:0,w:arena.width,h:arena.height};
let touchHudRects=[];
let pointer = null, askedFullscreen = false;
const TAU = Math.PI * 2;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const touchScreen = matchMedia("(pointer: coarse)");
const portraitTouch = matchMedia("(pointer: coarse) and (orientation: portrait)");
let rotationBlocked=false;
const weaponRequirements = [0, 2, 5];
const weaponNames = ["Пистолет", "Дробовик", "Гранатомёт"];
const DIR = [[1,0],[0,1],[-1,0],[0,-1]];
const COLORS = [
  ["#a87568","#ac796a","#a06d60","#bd8a75","#aa9d82","#e5a060"],
  ["#95746b","#9a796e","#8b6a61","#aa8d7e","#b69a88","#ca764e"],
  ["#666e68","#6d756e","#5c6863","#838a7e","#99a694","#c59657"],
  ["#695b68","#71626f","#5d505e","#89778b","#a5909d","#c37b55"],
  ["#8b7357","#91785e","#806a51","#aa8b69","#b49a7e","#d3924b"],
  ["#637a7b","#697f7e","#5b6d70","#849597","#a4aba3","#bd925c"],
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
const CHARACTER_W = 34, CHARACTER_H = 36;
const characters = new Image();
characters.addEventListener("load",()=>{ if(mode==="play")render(); });
characters.src = "art/characters.png";

const gunFrames = new Map();
function knifeArt(g,x,y,angle,s){
  const turn=(Math.round(angle/TAU*16)+16)%16, key="knife:"+turn;
  if(!gunFrames.has(key)){
    const art=document.createElement("canvas");
    art.width=art.height=44;
    const c=art.getContext("2d"), a=turn*TAU/16, dx=Math.cos(a),dy=Math.sin(a);
    const dot=(d,w,color)=>box(c,22+dx*d-dy*w,22+dy*d+dx*w,1,1,color);
    for(let d=-3;d<9;d++){
      const width=d===8?0:d>0?2:1;
      for(let w=-width;w<=width;w++)dot(d,w, Math.abs(w)===width||d===-3?"#171b22":d<1?"#96552e":w<0?"#deddd1":"#919ca1");
    }
    for(let w=-2;w<=2;w++)dot(0,w,"#26303a");
    dot(7,0,"#fff4d1");
    gunFrames.set(key,art);
  }
  g.drawImage(gunFrames.get(key),Math.round(x)-22*s,Math.round(y)-22*s,44*s,44*s);
}
function gunArt(g,x,y,angle,hero,weapon,s){
  if(weapon===KNIFE){knifeArt(g,x,y,angle,s);return;}
  const turn=(Math.round(angle/TAU*16)+16)%16;
  const key=`${hero}:${weapon}:${turn}`;
  if(!gunFrames.has(key)){
    const art=document.createElement("canvas");
    art.width=art.height=44;
    drawGunPixels(art.getContext("2d"),22,22,turn*TAU/16,hero,weapon,1);
    gunFrames.set(key,art);
  }
  g.drawImage(gunFrames.get(key),Math.round(x)-22*s,Math.round(y)-22*s,44*s,44*s);
}
function drawGunPixels(g,x,y,angle,hero,weapon,s){
  // Square pixels, even on a diagonal: no antialiased rotated rectangle.
  const dx=Math.cos(angle),dy=Math.sin(angle),nx=-dy,ny=dx;
  const length=hero?(weapon===0?10:weapon===1?16:16):14;
  const wide=weapon===2?5:3;
  const at=(d,w,shade)=>box(g,x+(dx*d+nx*w)*s,y+(dy*d+ny*w)*s,s,s,shade);
  for(let d=-3;d<=length+1;d++){
    const width=d<2?wide:wide-1;
    for(let w=-width;w<=width;w++){
      const outline=d===-3||d===length+1||Math.abs(w)===width;
      at(d,w,outline?"#141820":w===-width+1?"#596674":w>0?"#232c39":"#354354");
    }
  }
  for(let w=-wide;w<=wide;w++)at(length-1,w,Math.abs(w)===wide?"#141820":"#4e5e6f");
  for(let w=wide-1;w<=wide+3;w++)at(1,w,"#171c24");
  for(let w=wide;w<=wide+2;w++)at(2,w,"#25303c");
  if(weapon===2)for(let w=-1;w<=1;w++)at(length,w,"#94654c");
  for(let d=-1;d<=1;d++)for(let w=2;w<=3;w++)at(d,w,hero?(w===2?"#f58a26":"#b44c21"):(w===2?"#975033":"#68352a"));
}

function sprite(g,x,y,dir,hero,s=1,stride=0,weapon=0,dead=false,aim=dir*Math.PI/2) {
  if(!characters.complete||!characters.naturalWidth)return;
  g.imageSmoothingEnabled=false;
  const row=(hero?0:3)+(dir===1?0:dir===3?1:2);
  const ax=Math.round(x),ay=Math.round(y),back=dir===3,mirror=dir===2;
  const dx=Math.cos(aim),dy=Math.sin(aim);
  const drawGun=()=>gunArt(g,ax+(dx*7+(Math.abs(dy)>.3 ? .4 : 0))*s,ay+(dy*5+2)*s,aim,hero,weapon,s);
  const body=(left,top)=>g.drawImage(characters,(dead?0:stride)*CHARACTER_W,
    (dead?(hero?2:5):row)*CHARACTER_H,CHARACTER_W,CHARACTER_H,left,top,CHARACTER_W*s,CHARACTER_H*s);
  if(dead){
    g.save();g.translate(ax,ay);g.rotate(dir===0?Math.PI/2:-Math.PI/2);
    body(-17*s,-18*s);g.restore();return;
  }
  box(g,ax-11*s,ay+9*s,22*s,4*s,"#28202a32");
  box(g,ax-7*s,ay+11*s,14*s,3*s,"#21191e37");
  if(weapon!==null&&back)drawGun();
  g.save();
  if(mirror){g.translate(ax,0);g.scale(-1,1);body(-17*s,ay-23*s);}
  else body(ax-17*s,ay-23*s);
  g.restore();
  if(weapon!==null&&!back)drawGun();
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
let world, mode="menu", level=0, selected=0, action, frameTime=null, pendingFrame=null;
let mouse=null, pointerHeld=false, sound=true, audio;
let stickPointer=null, touchVector=null, firePointer=null, dodgePointer=null;
let weaponPress=null, overlayTouchPress=null;
const keys=new Set();
let browserStorage=null,embeddedLauncher=true;
try { browserStorage=localStorage; } catch {}
// A packaged page can briefly run while the existing launcher gate redirects.
// Only standalone (no injected gate config) may use the unscoped old save.
try { embeddedLauncher=typeof blueGameConfig!=="undefined"; } catch {}
const progressAccount=window.BLUE_PLATFORM_ACCOUNT??(embeddedLauncher?false:null);
const levelProgress=BlueGameProgress.create({storage:browserStorage,legacyStorage:window.BLUE_GAME_STORAGE??browserStorage,account:progressAccount,count:MAPS.length});
let progressState=levelProgress.sync(), saved=progressState.values;
function applyProgress(state){
  progressState=state;
  saved=state.values;
  updateLevelButtons();
  updateSaveStatus(state);
  if(mode==="play"&&world&&!world.resident)syncHud();
  return state;
}
function updateSaveStatus(state){
  const warning=$("save-status");
  warning.hidden=state.durable&&state.readable&&state.mirrorOk;
  warning.textContent=!state.durable?"Не сохранено · Повторить":!state.readable?"Проверить сохранение":"Обновить список";
  warning.title=!state.durable?"Не удалось надёжно сохранить прогресс. Не закрывай вкладку; повтори сохранение.":!state.readable?"Не удалось проверить локальное сохранение. Повтори проверку.":"Не удалось обновить общий список уровней. Повтори проверку.";
  warning.setAttribute("aria-label",warning.title);
}
function refreshProgress(event){
  return applyProgress(levelProgress.sync(event?.key===levelProgress.legacyEventKey?event.newValue:undefined));
}
const directions={KeyD:0,ArrowRight:0,KeyS:1,ArrowDown:1,KeyA:2,ArrowLeft:2,KeyW:3,ArrowUp:3};
const weaponButtons=[...$("weapons").querySelectorAll("button")];
const levelButtons=[];
const weaponMeters = weaponButtons.map(button => button.querySelector("i"));
const dodgeButton = $("touch-dodge");
const deepestClear = () => MAPS.reduce((last, _, i) => Number.isFinite(saved[i]) ? i + 1 : last, 0);
const weaponAvailable = (index, progress = deepestClear()) => progress >= weaponRequirements[index];
function selectWeapon(index) {
  if (mode !== "play" || world.resident || world.stealth || !weaponAvailable(index)) return;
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
const cell=(x,y)=>Math.floor(y/T)*world.cols+Math.floor(x/T);
const bounds=(cols,rows)=>[[0,0,cols,1],[0,rows-1,cols,1],[0,1,1,rows-2],[cols-1,1,1,rows-2]];
function dimensions(def){
  const cols=def.cols??BASE_COLS,rows=def.rows??BASE_ROWS;
  return {cols,rows,width:cols*T,height:rows*T};
}
// Preserve the original framing unless the hero approaches an actual touch control.
// Rectangles are cached in canvas pixels at layout time, not measured per frame.
// The envelope includes the sprite, weapon, muzzle flash and horizontal screen shake.
function avoidTouchHud(x,y,rects){
  let up=0,down=0;
  for(const r of rects){
    const gap=Math.max(0,r.left-(x+36),(x-36)-r.right);
    const t=clamp(1-gap/32,0,1),weight=t*t*(3-2*t);
    if(r.edge==="top")down=Math.max(down,Math.max(0,r.bottom+27-y)*weight);
    else up=Math.max(up,Math.max(0,y+29-r.top)*weight);
  }
  // In an unusually short viewport, compromise if the two safe regions meet.
  return up&&down?(up-down)/2:up-down;
}
function touchHudControls(){
  return [
    ["top",$("game-hud").querySelector(".level")],
    ["top",$("objective")],["top",$("health")],["top",$("pause")],
    ["bottom",$("weapons")],["bottom",$("stick")],
    ["bottom",$("touch-dodge")],["bottom",$("touch-action")]
  ];
}
function measureTouchHud(bounds,w,h){
  if(!touchScreen.matches||portraitTouch.matches)return [];
  const sx=w/bounds.width,sy=h/bounds.height;
  return touchHudControls().flatMap(([edge,node])=>{
    if(!node||node.hidden)return [];
    const r=node.getBoundingClientRect();
    if(!r.width||!r.height)return [];
    return [{edge,left:(r.left-bounds.left)*sx,right:(r.right-bounds.left)*sx,
      top:(r.top-bounds.top)*sy,bottom:(r.bottom-bounds.top)*sy}];
  });
}
function viewFor(world,w,h,hud=[]){
  const axis=(p,visible,total,before=0,after=0)=>{
    const usable=Math.max(1,visible-before-after);
    return Math.round(usable>=total?(total-usable)/2-before:
      clamp(p-usable/2-before,-before,total-visible+after));
  };
  const top=Math.min(32,h*.15),bottom=Math.min(w<h?56:33,h*.24);
  const x=axis(world.player.x,w,world.width),y=axis(world.player.y,h,world.height,top,bottom);
  const adjustment=avoidTouchHud(world.player.x-x,world.player.y-y,hud);
  return {x,y:Math.round(y+adjustment),w,h};
}
function viewportPixels(w,h){
  const zoom=clamp(Math.min(w,h)/320,1.35,4);
  return [Math.max(1,Math.round(w/zoom)),Math.max(1,Math.round(h/zoom))];
}
function sizeArena(){
  const bounds=arena.getBoundingClientRect(),{width,height}=bounds;
  if(!width||!height){touchHudRects=[];return;}
  const [w,h]=viewportPixels(width,height);
  if(arena.width!==w||arena.height!==h){arena.width=w;arena.height=h;}
  touchHudRects=measureTouchHud(bounds,w,h);
  if(world&&mode!=="menu")render();
}
function toWorld(point,view){
  return {x:view.x+point.u*view.w,y:view.y+point.v*view.h};
}
function requestPlayFullscreen(){
  if(askedFullscreen||document.fullscreenElement||portraitTouch.matches)return;
  askedFullscreen=true;
  const root=document.documentElement;
  if(!root.requestFullscreen||!document.fullscreenEnabled)return;
  try { Promise.resolve(root.requestFullscreen({navigationUI:"hide"})).catch(()=>{}); }
  catch { /* The game already fills the viewport. */ }
}
const pos=(x,y)=>({x:x*T+T/2,y:y*T+T/2});
function eachTile([x,y,w,h],fn) {
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)fn(i,j);
}
function wallAt(x,y) {
  return x<0 || y<0 || x>=world.width || y>=world.height || world.grid[cell(x,y)]!==0;
}
function collision(x,y,r=5) {
  return wallAt(x-r,y-r)||wallAt(x+r,y-r)||wallAt(x-r,y+r)||wallAt(x+r,y+r);
}
function ray(x,y,angle,max,withBarrels=true) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  for(let d=3;d<max;d+=3){
    const px=x+d*dx,py=y+d*dy;
    if(wallAt(px,py))return d;
    if(!withBarrels)continue;
    for(const barrel of world.barrels){
      if(!barrel.live)continue;
      const bx=px-barrel.x,by=py-barrel.y;
      // Reject outside the bounding square before doing the exact circular test.
      if(Math.abs(bx)<6&&Math.abs(by)<6&&length(bx,by)<6)return d;
    }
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
  if(world.grid[start]!==0||world.grid[end]!==0)return null;
  const {cols,rows}=world;
  const previous=new Int32Array(cols*rows).fill(-1);
  const queue=new Int32Array(cols*rows);
  queue[0]=start;
  let count=1;
  previous[start]=start;
  for(let i=0;i<count;i++){
    const current=queue[i];
    if(current===end){
      let step=end;
      while(previous[step]!==start)step=previous[step];
      return pos(step%cols,Math.floor(step/cols));
    }
    for(const delta of [1,-1,cols,-cols]){
      if(delta===1&&current%cols===cols-1||delta===-1&&current%cols===0)continue;
      const n=current+delta;
      if(world.grid[n]===0&&previous[n]===-1){
        previous[n]=current;
        queue[count++]=n;
      }
    }
  }
  return null;
}
function createMap(def) {
  const {cols,rows,width,height}=dimensions(def);
  const backdrop=document.createElement("canvas");
  backdrop.width=width; backdrop.height=height;
  const g=backdrop.getContext("2d");
  const [tile,lit,dark,rim,edge,orange]=COLORS[def.palette];
  box(g,0,0,width,height,def.palette===0?"#74534d":"#454144");
  eachTile([0,0,cols,rows],(x,y)=>{
    const xx=x*T,yy=y*T,n=noise(x,y);
    const checkered=def.palette===3&&(x+y)%2===0;
    box(g,xx,yy,19,19,checkered||n<.17?dark:n>.66?lit:tile);
    box(g,xx+1,yy+1,18,1,rim+"66");
    box(g,xx+1,yy+2,1,16,rim+"48");
    box(g,xx+2,yy+18,17,1,"#49364038");
    for(let i=0;i<11;i++){
      const dx=2+Math.floor(noise(x*11+i,y*7)*15);
      const dy=2+Math.floor(noise(x*6,y*13+i)*15);
      box(g,xx+dx,yy+dy,i%4===0?2:1,1,i%2?rim+"74":"#563a4426");
    }
    if(n>.96){
      box(g,xx+9,yy+9,4,1,"#65484c87");
      box(g,xx+12,yy+10,1,3,"#65484c87");
      box(g,xx+12,yy+13,5,1,"#65484c59");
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
  def.walls.concat(bounds(cols,rows)).forEach(([x,y,w,h])=>{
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
  dodgePointer=null;
  weaponPress=null;
  overlayTouchPress=null;
  resetStick();
}
function syncDialogInput() {
  const blocked=rotationBlocked||!$("overlay").hidden;
  for(const id of ["game-top","game-hud","arena","weapons","game-touch"])$(id).inert=blocked;
}
function setOverlayVisible(visible) {
  $("overlay").hidden=!visible;
  syncDialogInput();
}
function keepDialogFocus(event,controls) {
  const count=controls.length;
  if(!count)return;
  const index=Array.prototype.indexOf.call(controls,document.activeElement);
  const next=index<0?(event.shiftKey?count-1:0):(index+(event.shiftKey?-1:1)+count)%count;
  // Include links even where the browser's default Tab order skips them.
  event.preventDefault();
  controls[next].focus();
}
function syncOrientation() {
  const blocked=mode!=="menu"&&portraitTouch.matches;
  if(rotationBlocked===blocked)return;
  rotationBlocked=blocked;
  $("rotate-screen").hidden=!blocked;
  $("game").inert=blocked;
  syncDialogInput();
  if(blocked){
    stopFrames();
    resetInput();
    pointer=mouse=null;
    $("rotate-back").focus();
  }else if(mode!=="menu"){
    (mode==="play"?arena:$("action")).focus();
    sizeArena();
    queueFrame();
  }
}
function loadLevel(index) {
  level=index;
  loadScene(MAPS[index]);
}
function loadScene(def) {
  stopFrames();
  const inHouse=!!def.resident,stealth=!inHouse&&level<STEALTH_LEVELS;
  const dims=dimensions(def);
  selected=stealth?KNIFE:0;
  mode="play";
  resetInput();
  pointer=mouse=null;
  const grid=new Uint8Array(dims.cols*dims.rows);
  const solid=[...def.walls,...def.props,...bounds(dims.cols,dims.rows)];
  solid.forEach(shape=>eachTile(shape,(x,y)=>grid[y*dims.cols+x]=1));
  world={
    ...dims, stealth, slash:0, slashAngle:0,
    dodgeTime:0, dodgeCooldown:0, dodgeVector:[0,0],
    grid, def, backdrop:createMap(def), exit:pos(...def.exit), resident:inHouse?pos(...def.resident):null, time:0, cooldown:0, flash:0, shake:0, hurt:0,
    player:{...pos(...def.start),dir:3,hp:3,walk:0},
    enemies:def.dogs.map(([x,y,dir,endX,endY],i)=>{
      const home=pos(x,y);
      const patrol=Number.isInteger(endX)&&Number.isInteger(endY)?{
        stops:[home,pos(endX,endY)],index:1,wait:2.6+(i%3)*.45,pause:1.7+(i%3)*.35
      }:null;
      return {...home,home,dir,patrol,hp:i%4===3&&level>=2?2:1,phase:i*.9,shot:.5+i%3*.16,search:0,retry:0,watch:1.05+i*.13,walk:0};
    }),
    coverRevision:0,
    barrels:def.barrels.map(([x,y])=>({...pos(x,y),live:true})),
    bullets:[], explosions:[], particles:[],
    left:def.dogs.length, cleared:false
  };
  setOverlayVisible(false);
  $("home").hidden=true;
  $("game").hidden=false;
  document.body.classList.add("playing");
  document.body.classList.toggle("in-house",inHouse);
  document.body.classList.toggle("stealth",stealth);
  $("level-no").hidden=inHouse;
  $("weapons").hidden=inHouse;
  $("health").hidden=inHouse;
  $("level-no").textContent=String(level+1).padStart(2,"0")+"/"+MAPS.length;
  $("level-name").textContent=def.name;
  $("touch-action").textContent=inHouse?"Действие":stealth?"Удар":"Огонь";
  dodgeButton.hidden=inHouse;
  dodgeButton.disabled=false;
  $("notice").textContent="";
  arena.setAttribute("aria-label",inHouse?"Дом. Подойди к Снюсоеду и нажми E, чтобы поговорить.":stealth?"WASD или стрелки. Подкрадись сзади вне сектора обзора. Нож: щелчок или пробел.":"WASD или стрелки — движение. Щелчок или пробел — огонь.");
  if(inHouse)updateHousePrompt();
  else syncHud();
  syncOrientation();
  if(!rotationBlocked)arena.focus();
  sizeArena();
  render();
  queueFrame();
}
function syncHud(){
  $("objective").textContent=world.cleared?"К выходу":"Таксы: "+world.left;
  $("health").textContent="♥".repeat(world.player.hp)+"♡".repeat(3-world.player.hp);
  $("health").setAttribute("aria-label","Здоровье: "+world.player.hp+" из 3");
  const progress = deepestClear();
  weaponButtons.forEach((button, i) => {
    const unlocked = world.stealth?i===0:weaponAvailable(i,progress);
    button.hidden=world.stealth&&i>0;
    button.disabled = !unlocked;
    button.setAttribute("aria-pressed", String(unlocked && (world.stealth||i === selected)));
    button.querySelector("span").textContent = world.stealth?"Нож":weaponNames[i];
    button.title = world.stealth?"Подкрадись сзади. Удар: щелчок или пробел.":unlocked ? weaponNames[i] : `${weaponNames[i]} откроется после уровня ${weaponRequirements[i]}`;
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
  const keyboard=touchScreen.matches?"":"E — ";
  const prompt=target==="resident"?keyboard+"Поговорить":target==="exit"?keyboard+"Выйти в меню":"Подойди к Снюсоеду";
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
function knifeTarget(player,enemies,aim,hasLine){
  let target=null,nearest=KNIFE_RANGE;
  for(const guard of enemies){
    if(guard.hp<=0||guard.seesPlayer)continue;
    const dx=guard.x-player.x,dy=guard.y-player.y,dist=Math.hypot(dx,dy);
    if(dist<2||dist>nearest)continue;
    const at=Math.atan2(dy,dx);
    if(Math.abs(angleDiff(at,aim))>1.0)continue;
    const behind=Math.abs(angleDiff(at+Math.PI,guard.dir*Math.PI/2))>=Math.PI*.61;
    if(!behind||!hasLine(player,guard))continue;
    nearest=dist;
    target=guard;
  }
  return target;
}
function knifeAim(p){
  return mouse&&length(mouse.x-p.x,mouse.y-p.y)>4?Math.atan2(mouse.y-p.y,mouse.x-p.x):p.dir*Math.PI/2;
}
function swingKnife(){
  const p=world.player,a=knifeAim(p);
  const target=knifeTarget(p,world.enemies,a,visible);
  p.dir=facing(Math.cos(a),Math.sin(a));
  world.slash=.16;world.slashAngle=a;
  world.cooldown=world.cooldownMax=.43;
  if(target)damageDog(target,target.hp);
}
function attack(){
  if(world.stealth){swingKnife();return;}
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
      world.coverRevision++;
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
  if(d>.001){a.walk+=d;a.stepFrameUntil=world.time+.11;}
  return d;
}
function guardRange(scene,stage){return scene.stealth?86+stage*5:101+stage*3;}
function walkPatrol(e,dt){
  const patrol=e.patrol;
  if(patrol.wait>0){patrol.wait=Math.max(0,patrol.wait-dt);return;}
  const stop=patrol.stops[patrol.index];
  const distance=length(stop.x-e.x,stop.y-e.y);
  if(distance<.8){
    patrol.index=1-patrol.index;
    patrol.wait=patrol.pause;
    return;
  }
  const next=visible(e,stop,false)?stop:pathTo(e.x,e.y,stop);
  if(!next)return;
  const dx=next.x-e.x,dy=next.y-e.y,len=length(dx,dy);
  if(len<.1)return;
  const step=Math.min(len,(25+level*2)*dt);
  e.dir=facing(dx,dy);
  moveActor(e,dx/len*step,dy/len*step);
}
function enemyTick(e,dt){
  if(e.hp<=0)return;
  e.hit=Math.max(0,(e.hit||0)-dt);
  const p=world.player, dx=p.x-e.x,dy=p.y-e.y,d=length(dx,dy),a=Math.atan2(dy,dx);
  const seen=d<guardRange(world,level)&&Math.abs(angleDiff(a,e.dir*Math.PI/2))<HALF_CONE&&visible(e,p);
  e.seesPlayer=seen;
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
    if(e.patrol){
      walkPatrol(e,dt);
      return;
    }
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
      world.coverRevision++;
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
  refreshProgress();
  const before = deepestClear();
  applyProgress(levelProgress.record(level,time));
  const after = deepestClear();
  const newWeapons = weaponNames.filter((_, i) => weaponAvailable(i, after) && !weaponAvailable(i, before));
  sfx("win");
  const last=level===MAPS.length-1,next=level+1;
  const title=last?"Последний этаж чист":"Уровень пройден";
  const mode=last?"won":"cleared";
  const label=last?"Выбрать уровень":"Следующий уровень";
  const proceed=last?()=>showMenu(true):()=>loadLevel(next);
  function resultOverlay(){
    const complete=Object.keys(saved).filter(k=>Number.isFinite(saved[k])&&MAPS[k]).length;
    const info=last?`Пройдено уровней: ${complete} из ${MAPS.length}.`:`Время: ${time.toFixed(1)} сек.${newWeapons.length ? ` · Открыто оружие: ${newWeapons.join(", ")}` : ""}`;
    if(!progressState.durable){
      showOverlay(mode,title,info+" Часть прогресса пока только в этой вкладке. Не закрывай её: проверь хранилище и повтори сохранение.","Повторить сохранение",()=>{refreshProgress();resultOverlay();});
    }else{
      showOverlay(mode,title,info+(progressState.mirrorOk?"":" Результат сохранён на устройстве; общий список пока не обновлён."),label,proceed);
    }
  }
  resultOverlay();
}
function tick(dt){
  world.time+=dt;
  world.cooldown=Math.max(0,world.cooldown-dt);
  world.flash=Math.max(0,world.flash-dt);
  world.slash=Math.max(0,world.slash-dt);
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
  if(pointer)mouse=toWorld(pointer,viewFor(world,arena.width,arena.height));
  if(pointerHeld&&mouse&&length(mouse.x-p.x,mouse.y-p.y)>4)p.dir=facing(mouse.x-p.x,mouse.y-p.y);
  if(!dashing&&(pointerHeld||firePointer!==null||keys.has("Space"))&&world.cooldown<=0)attack();
  for(const e of world.enemies)enemyTick(e,dt);
  world.bullets=world.bullets.filter(b=>mode==="play"&&bulletTick(b,dt));
  world.explosions=world.explosions.filter(e=>(e.life-=dt)>0);
  world.particles=world.particles.filter(v=>{
    v.x+=v.vx*dt; v.y+=v.vy*dt; v.vx*=.93;v.vy*=.93;
    return (v.life-=dt)>0;
  });
  if(mode==="play"&&world.cleared&&length(p.x-world.exit.x,p.y-world.exit.y)<12)finishLevel();
}

function walkFrame(actor){return actor.stepFrameUntil>world.time?1+Math.floor(actor.walk/5)%2:0;}

// Only the visual cone is cached. Enemy detection still checks line of sight every tick.
function guardCone(e,range){
  const {x,y,dir}=e, revision=world.coverRevision;
  const cached=e.renderCone;
  if(cached&&cached.x===x&&cached.y===y&&cached.dir===dir&&
    cached.range===range&&cached.revision===revision)return cached.points;
  const a=dir*Math.PI/2,points=[[x,y]];
  for(let i=0;i<=16;i++){
    const angle=a-HALF_CONE+i*HALF_CONE/8,d=ray(x,y,angle,range);
    points.push([Math.round(x+Math.cos(angle)*d),Math.round(y+Math.sin(angle)*d)]);
  }
  e.renderCone={x,y,dir,range,revision,points};
  return points;
}

function render() {
  const g=ctx, p=world.player;
  frameView=viewFor(world,arena.width,arena.height,touchHudRects);
  const {x:cameraX,y:cameraY,w,h}=frameView;
  g.setTransform(1,0,0,1,0,0);
  g.imageSmoothingEnabled=false;
  box(g,0,0,w,h,"#161a22");
  g.translate(-cameraX,-cameraY);
  if(pointer)mouse=toWorld(pointer,frameView);
  const shakeX=world.shake>0&&mode==="play"&&!reducedMotion.matches
    ?Math.round(Math.sin(world.time*31)*world.shake*8):0;
  if(shakeX)g.translate(shakeX,0);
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
    if(p.y<npc.y)sprite(g,p.x,p.y,p.dir,true,1,walkFrame(p),null);
    residentArt(g,npc);
    if(p.y>=npc.y)sprite(g,p.x,p.y,p.dir,true,1,walkFrame(p),null);
    if(houseTarget()==="resident")box(g,npc.x-2,npc.y-43,5,3,"#f1d98c");
    return;
  }
  const inFrame=(a,margin)=>a.x>=cameraX-margin&&a.y>=cameraY-margin&&a.x<=cameraX+w+margin&&a.y<=cameraY+h+margin;
  const readyTarget=world.stealth&&mode==="play"?knifeTarget(p,world.enemies,knifeAim(p),visible):null;
  for(const e of world.enemies){
    if(!inFrame(e,e.hp<=0?24:guardRange(world,level)+16))continue;
    if(e.hp<=0){
      box(g,e.x-10,e.y-5,21,10,"#733849");
      box(g,e.x+5,e.y-8,8,4,"#9f4d4a");
      sprite(g,e.x,e.y,e.dir,false,1,0,0,true);
      continue;
    }
    const active=e.search>0,points=guardCone(e,guardRange(world,level));
    if (e.warning > 0) {
      const dx = Math.cos(e.aim), dy = Math.sin(e.aim);
      const reach = ray(e.x,e.y,e.aim,150);
      g.beginPath();g.moveTo(e.x,e.y);g.lineTo(e.x+dx*reach,e.y+dy*reach);
      g.strokeStyle="#ef987a9c";g.lineWidth=1;g.stroke();
    }
    poly(g,points,e.seesPlayer?"#ed786051":active?"#e9b87938":world.stealth?"#f2d08836":"#f2d4b019");
  }
  for(const b of world.barrels){
    if(!inFrame(b,15))continue;
    if(b.live)barrelArt(g,b.x,b.y);
    else box(g,b.x-6,b.y-4,12,8,"#20263d");
  }
  [...world.enemies.filter(e=>e.hp>0&&inFrame(e,40)),p].sort((a,b)=>a.y-b.y).forEach(e=>{
    const hero=e===p;
    const stride=walkFrame(e);
    if(!hero || world.hurt===0 || Math.ceil(world.hurt*17)%2){
      const aim=hero&&world.slash>0?world.slashAngle:hero&&world.flash>0?world.flashAngle:
        !hero&&e.warning>0?e.aim:e.dir*Math.PI/2;
      sprite(g,e.x,e.y,facing(Math.cos(aim),Math.sin(aim)),hero,1,stride,hero?selected:1,false,aim);
    }
    if(!hero && e.search>0)box(g,e.x-1,e.y-26,3,2,e.hit>0?"#ffeac4":"#ff8b6a");
  });
  if(readyTarget&&world.cooldown===0){
    const x=readyTarget.x,y=readyTarget.y-29;
    poly(g,[[x-3,y],[x+3,y],[x,y+3]],"#fff2c4");
  }
  if(world.slash>0){
    const a=world.slashAngle;
    for(let i=0;i<7;i++){
      const theta=a-.88+i*.29, r=19+i%2;
      box(g,p.x+Math.cos(theta)*r,p.y+Math.sin(theta)*r,2,2,i>1&&i<5?"#fff1c8":"#ca9d6d");
    }
  }
  if(world.flash>0){
    const reach=selected===0?19:25;
    const x=p.x+Math.cos(world.flashAngle)*reach,y=p.y+Math.sin(world.flashAngle)*reach+2;
    box(g,x-3,y-2,7,5,"#f0782e");box(g,x-2,y-3,5,7,"#ffae43");box(g,x-1,y-1,3,3,"#fff0af");
  }
  // Cull drawing only; projectiles, blasts and particles still update off screen.
  const effectInFrame=(a,margin)=>
    a.x+shakeX>=cameraX-margin&&a.y>=cameraY-margin&&
    a.x+shakeX<=cameraX+w+margin&&a.y<=cameraY+h+margin;
  for(const b of world.bullets){
    if(!effectInFrame(b,12))continue;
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
    if(!effectInFrame(e,r+1))continue;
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
  for(const v of world.particles){
    if(effectInFrame(v,v.size+1))box(g,v.x,v.y,v.size,v.size,v.color);
  }
  if (mouse && mode === "play") {
    box(g, mouse.x - 4, mouse.y, 9, 1, "#fff0c4");
    box(g, mouse.x, mouse.y - 4, 1, 9, "#fff0c4");
  }
  for (const [i, meter] of weaponMeters.entries()) {
    const chosen=world.stealth?i===0:i===selected;
    if (!chosen && meter.style.transform === "scaleX(1)") continue;
    const remaining = chosen ? world.cooldown / (world.cooldownMax || 1) : 0;
    const value = `scaleX(${Math.round((1-remaining)*40)/40})`;
    if (meter.style.transform !== value) meter.style.transform = value;
  }
}
function showOverlay(next,title,info,label,fn) {
  mode=next;
  stopFrames();
  resetInput();
  $("notice").innerHTML="";
  $("overlay-title").textContent=title;
  $("overlay-info").textContent=info;
  $("action").textContent=label;
  setOverlayVisible(true);
  action=fn;
  if(!rotationBlocked) $("action").focus();
}
function resumeScene(){
  mode="play";
  setOverlayVisible(false);
  syncOrientation();
  if(!rotationBlocked)arena.focus();
  queueFrame();
}
function pause() {
  if(mode==="play")showOverlay("pause","Пауза",world.def.name,"Продолжить",resumeScene);
  else if(mode==="pause"||mode==="dialogue")action();
}
function showMenu(openLevels=false) {
  mode="menu";
  refreshProgress();
  setOverlayVisible(false);
  syncOrientation();
  stopFrames();
  resetInput();
  pointer=mouse=null;
  document.body.classList.remove("playing","in-house","stealth");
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
    pointer=mouse=null;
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
    pointer=mouse=null;
    if(touchVector)world.player.dir=facing(...touchVector);
    if(world.cooldown<=0&&world.dodgeTime===0)attack();
  });
  for(const event of ["pointerup","pointercancel","lostpointercapture"]){
    button.addEventListener(event,e=>{if(e.pointerId===firePointer)firePointer=null;});
  }
  // A second finger can produce pointer events without a native click.
  dodgeButton.addEventListener("pointerdown",e=>{
    if(mode!=="play"||dodgePointer!==null||dodgeButton.disabled||e.button!==0)return;
    dodgePointer=e.pointerId;
    dodgeButton.setPointerCapture(e.pointerId);
  });
  dodgeButton.addEventListener("pointerup",e=>{
    if(e.pointerId!==dodgePointer)return;
    dodgePointer=null;
    if(dodgeButton.contains(document.elementFromPoint(e.clientX,e.clientY)))dodge();
  });
  for(const event of ["pointercancel","lostpointercapture"]){
    dodgeButton.addEventListener(event,e=>{if(e.pointerId===dodgePointer)dodgePointer=null;});
  }
  dodgeButton.addEventListener("click",e=>{if(e.detail===0)dodge();});
  button.addEventListener("click",e=>{
    if(mode!=="play"||e.detail!==0)return;
    if(world.resident)houseAction();
    else if(world.cooldown<=0&&world.dodgeTime===0)attack();
  });
}
// A second contact can reach pointerdown/up without producing a click.
// Pause uses the active gameplay pointer IDs, not the browser's primary flag.
function bindOverlayTouchTap(button,available,activate){
  const owns=e=>overlayTouchPress?.button===button&&overlayTouchPress.id===e.pointerId;
  button.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="touch"||e.button!==0||overlayTouchPress||!available(e))return;
    e.preventDefault();
    overlayTouchPress={button,id:e.pointerId};
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener("pointerup",e=>{
    if(!owns(e))return;
    overlayTouchPress=null;
    if(available(e)&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))activate();
  });
  for(const event of ["pointercancel","lostpointercapture"]){
    button.addEventListener(event,e=>{if(owns(e))overlayTouchPress=null;});
  }
}
function setup(){
  if(window.BLUE_PLATFORM_HOME){
    const home=new URL(window.BLUE_PLATFORM_HOME);
    home.searchParams.set("return","blue-game");
    for(const link of document.querySelectorAll("a.launcher-exit"))link.href=home.href;
  }
  titleArt();
  MAPS.forEach((map,i)=>{
    const b=document.createElement("button"),num=document.createElement("span");
    num.textContent=String(i+1).padStart(2,"0");
    b.append(num,document.createTextNode(map.name));
    b.onclick=()=>{requestPlayFullscreen();loadLevel(i);};
    $("level-list").append(b);
    levelButtons.push(b);
  });
  updateLevelButtons();
  const saveStatus=$("save-status");
  saveStatus.onclick=()=>refreshProgress();
  updateSaveStatus(progressState);
  window.addEventListener("storage",event=>{if(levelProgress.relevant(event.key))refreshProgress(event);});
  window.addEventListener("focus",()=>refreshProgress());
  window.addEventListener("pageshow",()=>refreshProgress());
  arena.tabIndex=0;
  $("start").onclick=()=>{refreshProgress();requestPlayFullscreen();loadLevel(recommendedLevel());};
  $("enter-house").onclick=()=>{requestPlayFullscreen();loadScene(HOUSE);};
  if(typeof ResizeObserver==="function"){
    const layoutObserver=new ResizeObserver(sizeArena);
    layoutObserver.observe(arena);
    for(const [,node] of touchHudControls())if(node)layoutObserver.observe(node);
  }
  window.addEventListener("resize",()=>{syncOrientation();sizeArena();});
  portraitTouch.addEventListener?.("change",syncOrientation);
  touchScreen.addEventListener?.("change",sizeArena);
  setupTouchControls();
  $("chapters").setAttribute("aria-controls","level-panel");
  $("chapters").setAttribute("aria-expanded","false");
  $("chapters").onclick=()=>{
    refreshProgress();
    $("level-panel").hidden=!$("level-panel").hidden;
    $("chapters").setAttribute("aria-expanded",String(!$("level-panel").hidden));
  };
  $("brand").onclick=()=>showMenu();
  $("quit").onclick=()=>showMenu();
  $("rotate-back").onclick=()=>showMenu();
  const pauseButton=$("pause"),actionButton=$("action");
  const canPause=()=>mode==="play"&&!rotationBlocked;
  const canResume=()=>mode==="pause"&&!rotationBlocked;
  pauseButton.onclick=()=>{if(canPause())pause();};
  actionButton.onclick=()=>{if(!$("overlay").hidden&&!rotationBlocked)action();};
  bindOverlayTouchTap(pauseButton,e=>canPause()&&(stickPointer!==null||firePointer!==null)&&e.pointerId!==stickPointer&&e.pointerId!==firePointer,pause);
  bindOverlayTouchTap(actionButton,canResume,resumeScene);
  function toggleSound(){
    sound=!sound;
    for(const id of ["sound","pause-sound"])$(id).setAttribute("aria-pressed",String(sound));
    if(sound)sfx("clear");
  }
  $("sound").onclick=$("pause-sound").onclick=toggleSound;
  weaponButtons.forEach((button,i)=>{
    const choose=()=>{
      if(selected!==i)selectWeapon(i);
      if(mode==="play"&&document.activeElement!==arena)arena.focus();
    };
    button.onclick=choose;
    // Adding a gameplay finger before lifting the weapon finger can swallow
    // its click even when the weapon finger was the primary contact.
    button.addEventListener("pointerdown",e=>{
      if(e.pointerType!=="touch"||e.button!==0||mode!=="play"||rotationBlocked||button.disabled||weaponPress)return;
      weaponPress={id:e.pointerId,button,primary:e.isPrimary};
      if(!e.isPrimary)button.setPointerCapture(e.pointerId);
    });
    const owns=e=>weaponPress?.button===button&&weaponPress.id===e.pointerId;
    button.addEventListener("pointerup",e=>{
      if(!owns(e))return;
      const primary=weaponPress.primary;
      weaponPress=null;
      const otherHeld=(stickPointer!==null&&stickPointer!==e.pointerId)||(firePointer!==null&&firePointer!==e.pointerId);
      if((!primary||otherHeld)&&!rotationBlocked&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))choose();
    });
    for(const event of ["pointercancel","lostpointercapture"]){
      button.addEventListener(event,e=>{if(owns(e))weaponPress=null;});
    }
  });
  function trackMouse(e){
    if(e.pointerType==="touch")return;
    const rect=arena.getBoundingClientRect();
    pointer={u:(e.clientX-rect.left)/rect.width,v:(e.clientY-rect.top)/rect.height};
    mouse=toWorld(pointer,frameView);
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
      attack();
    }
  });
  arena.addEventListener("pointerleave",()=>{pointer=mouse=null;pointerHeld=false;});
  window.addEventListener("pointerup",()=>pointerHeld=false);
  window.addEventListener("pointercancel",()=>pointerHeld=false);
  function suspendPlay(){
    resetInput();
    if(mode==="play"&&!rotationBlocked&&!portraitTouch.matches)pause();
  }
  window.addEventListener("blur",suspendPlay);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)suspendPlay();
    else {refreshProgress();queueFrame();}
  });
  document.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.code;
    if(rotationBlocked||mode!=="menu"&&portraitTouch.matches){
      if(k==="Tab"&&rotationBlocked)keepDialogFocus(e,[$("rotate-back")]);
      if(k==="Escape"&&!e.repeat){e.preventDefault();showMenu();}
      return;
    }
    if(k==="Tab"&&!$("overlay").hidden){
      keepDialogFocus(e,$("overlay").querySelectorAll("button:not(:disabled),a[href]"));
      return;
    }
    if(k==="Enter"&&!e.repeat&&mode==="menu"&&(e.target===document.body||e.target===arena)){
      e.preventDefault();refreshProgress();requestPlayFullscreen();loadLevel(recommendedLevel());return;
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
      // A held key can repeat after pause or retry has cleared the input state.
      if(!e.repeat)keys.add(k);
    }
    if(!world.resident&&/^Digit[1-3]$/.test(k)){
      selectWeapon(Number(k.at(-1))-1);
    }
  });
  document.addEventListener("keyup",e=>keys.delete(e.code));
}
function queueFrame() {
  if(pendingFrame===null && mode==="play" && !document.hidden && !portraitTouch.matches)
    pendingFrame=requestAnimationFrame(frame);
}
function stopFrames() {
  if(pendingFrame!==null)cancelAnimationFrame(pendingFrame);
  pendingFrame=frameTime=null;
}
function frame(t) {
  pendingFrame=null;
  if(mode!=="play" || document.hidden || portraitTouch.matches){frameTime=null;return;}
  const dt=frameTime===null ? 0 : Math.min(.034,Math.max(0,(t-frameTime)/1000));
  frameTime=t;
  tick(dt);
  render();
  queueFrame();
}
setup();
