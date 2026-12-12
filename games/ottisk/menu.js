'use strict';
const $=id=>document.getElementById(id);
const art=$('machine'),c=art.getContext('2d'),base=document.createElement('canvas');
base.width=base.height=1040;
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||readPreference('less-motion','0')==='1';
let field,engraving;
function background(){
  const p=$('paper'),ratio=Math.min(1.5,devicePixelRatio);
  p.width=innerWidth*ratio;p.height=innerHeight*ratio;
  const w=innerWidth,h=innerHeight;
  const b=art.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;
  const r=b.width*.335;
  field=new ContourField({worldSize:{width:w,height:h},palette:{ridge:[221,227,207],line:'77,101,80'},
    relief(x,y){
      const dx=x-cx,dy=y-cy;
      const lake=Math.hypot(dx,dy*.96)-r+Math.sin(dy/64)*14+Math.cos(dx/80+dy/85)*14;
      const text=Math.hypot((x-w*.23)*.84,y-h*.51)-w*.38;
      const d=w>h?Math.min(lake,text)-Math.max(0,115-Math.abs(text-lake))**2/460:lake;
      return Math.min(179,Math.max(-340,d*.67+12*Math.sin(x/178+y/104)));
    }});
  engraving=new ContourPainting(field,1.25);engraving.prepare();
  paintPaper(0);
  const a=base.getContext('2d');
  a.clearRect(0,0,1040,1040);a.save();a.translate(520,520);
  ring(a,0,0,362,null,'#3e5a5280',1.6);
  ticks(a,0,0,360,120,12,'#2d4d4790');
  ring(a,0,0,315,null,'#b34a31a6',1.6,.9,5.25);
  for(let j=0;j<4;j++){
    a.rotate(Math.PI/2);
    line(a,0,327,0,409,inkBlack,1.5);
    line(a,-13,389,13,389,inkBlack,1.5);
    ring(a,0,362,7,parchment,inkBlack,1.5);
  }
  for(const [x,y,u,v] of [[-342,-91,225,-238],[318,-100,202,314],[-237,212,202,314]]){
    line(a,x,y,u,v,scarlet,2);
  }
  for(const [x,y] of [[-342,-91],[202,314]]){
    disk(a,x,y,17);screw(a,x,y,8);
  }
  a.restore();
}
function paintPaper(t){
  const p=$('paper'),g=p.getContext('2d');
  field.warp.update(still()?null:t);
  g.setTransform(p.width/innerWidth,0,0,p.height/innerHeight,0,0);
  engraving.draw(g);
}
let look={x:-.7,y:.28},last=0;
function animate(now=0){
  requestAnimationFrame(animate);
  if(document.hidden||$('splash').open||$('ottisk-stage')||$('cinema').open||now-last<32)return;
  last=now;
  const t=still()?0:now/1000;
  paintPaper(t*.72);
  c.clearRect(0,0,1040,1040);c.drawImage(base,0,0);
  c.save();c.translate(520,520);
  gear(c,225,-238,84,t*.24,pigments.bronze,24);
  gear(c,318,-100,57,-t*.36,pigments.iron,16);
  gear(c,-237,212,75,-t*.22,pigments.iron,20);
  gear(c,-135,311,45,t*.37,pigments.bronze,12);
  for(const [x,y,r] of [[-257,-205,24],[121,251,14],[225,115,31],[-279,71,10],[-196,-89,9],[64,-204,14],[79,-248,6],[233,178,8]]){
    const Y=y+Math.sin(x+t*1.6)*8;
    ring(c,x,Y,r,inkBlack);
  }
  c.translate(-3,Math.sin(t*1.8)*14);c.rotate(Math.sin(t*.9)*.055);
  const face=still()?{x:-.7,y:.35}:look;
  droplet(c,0,0,137,face,t);
  c.restore();
}
window.addEventListener('pointermove',e=>{
  const b=art.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
  const len=Math.max(65,Math.hypot(x,y));
  look={x:x/len,y:y/len};
});
function refresh(){
  const p=campaignProgress(),ch=chapters[p.unlocked],end=p.completed.length===chapters.length;
  const start=$('start');

  start.href=end?chapters[0].url:ch.url;
  $('exit').href=window.BLUE_PLATFORM_HOME||'../../';
}
function list(){
  const progress=campaignProgress();
  $('list').replaceChildren(...acts.map((name,i)=>{
    const section=document.createElement('section');
    const title=document.createElement('h3');
    title.textContent=name;section.append(title);
    for(const entry of chapters.filter(c=>c.act===i)){
      const open=entry.index<=progress.unlocked;
      const link=document.createElement(open?'a':'span');
      if(open)link.href=entry.url;

      const caption=document.createElement('span');
      caption.textContent=String(entry.index+1).padStart(2,'0')+'  '+entry.title;
      link.append(caption);
      const mark=document.createElement('b');
      mark.textContent=!open?'–':progress.completed.includes(entry.number)?'✓':'';
      link.append(mark);section.append(link);
    }
    return section;
  }));
}
$('chapters').onclick=()=>{list();$('book').showModal();};
$('options').onclick=()=>$('settings').showModal();
for(const el of document.querySelectorAll('.close'))el.onclick=()=>el.closest('dialog').close();
for(const [id,key,on,initial] of [['effects','muted','0','0'],['music','music','1','1'],['still','less-motion','1','0']]){
  const el=$(id);
  el.checked=readPreference(key,initial)===on;
  el.onchange=()=>writePreference(key,el.checked?on:on==='1'?'0':'1');
}
const film=$('film'),cinema=$('cinema');
function fullscreen(){
  if(document.fullscreenEnabled&&!document.fullscreenElement)
    document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
}
function enterLevel(url){
  if($('ottisk-stage'))return;
  if(!document.fullscreenElement)fullscreen();
  if($('book').open)$('book').close();
  if($('settings').open)$('settings').close();
  // Keep the fullscreen document alive between sheets, including after the film.
  const stage=document.createElement('iframe');
  stage.id='ottisk-stage';
  stage.title='Оттиск';
  stage.src=url;
  stage.allow='autoplay; fullscreen';
  stage.onload=()=>stage.contentWindow.focus();
  document.body.append(stage);
  for(const item of document.querySelectorAll('body > header,body > main,body > footer'))item.inert=true;
}
$('list').addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();enterLevel(a.href);
});
let duration=90,firstRun=false,splashTimer;
function soundLabel(){
  $('voice').textContent=film.muted?'Включить звук':'Выключить звук';
}
function showFilm(n=90){
  duration=n;
  $('error').textContent='';
  $('switch').hidden=firstRun;
  $('switch').textContent=n===90?'Версия 1:00':'Версия 1:30';
  if(!cinema.open)cinema.showModal();
  film.src='media/motion/opening-'+n+'.mp4';
  film.muted=readPreference('muted','0')==='1';
  soundLabel();
  film.play().catch(async()=>{
    if(!cinema.open||!film.paused)return;
    film.muted=true;soundLabel();
    try{await film.play();}catch{film.controls=true;}
  });
}
function finish(){
  if(!cinema.open)return;
  film.pause();cinema.close();
  if(firstRun)writePreference('opening-v2','1');
  firstRun=false;
}
film.onended=finish;
film.onerror=()=>{if(cinema.open)$('error').textContent='Видео недоступно';};
film.onclick=()=>film.paused?film.play().catch(()=>{}):film.pause();
$('voice').onclick=()=>{film.muted=!film.muted;soundLabel();if(film.paused)film.play().catch(()=>{});};
$('films').onclick=()=>showFilm();
$('switch').onclick=()=>showFilm(duration===90?60:90);
$('skip').onclick=finish;
cinema.oncancel=e=>{e.preventDefault();finish();};
$('start').onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();enterLevel($('start').href);
};
const splash=$('splash');
function stock(){
  const paper=$('stock'),g=paper.getContext('2d');
  paper.width=innerWidth;paper.height=innerHeight;
  g.fillStyle=g.createPattern(paperStock,'repeat');g.fillRect(0,0,paper.width,paper.height);
}
function prologue(){
  clearTimeout(splashTimer);
  if(!splash.open)return;
  splash.close();showFilm();
}
if(readPreference('opening-v2','0')!=='1'){
  firstRun=true;
  splash.showModal();stock();
  splashTimer=setTimeout(prologue,2300);
  splash.onclick=prologue;
  splash.oncancel=e=>{e.preventDefault();prologue();};
}
window.addEventListener('pageshow',refresh);
window.addEventListener('resize',()=>{if(splash.open)stock();if(!$('ottisk-stage'))background();});
background();animate();refresh();
