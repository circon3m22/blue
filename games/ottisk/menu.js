'use strict';
const $=id=>document.getElementById(id);
const art=$('machine'),c=art.getContext('2d'),base=document.createElement('canvas');
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||readPreference('less-motion','0')==='1';
const upright=()=>innerHeight>innerWidth*1.28;
const matrix=document.querySelector('.seal');
let field,engraving,unit,scale;
const pressInk='#ad402a',pine='#345950';
function background(){
  const p=$('paper'),ratio=Math.min(1.5,devicePixelRatio);
  const w=innerWidth,h=innerHeight;
  p.width=art.width=base.width=w*ratio;
  p.height=art.height=base.height=h*ratio;
  unit=matrix.getBoundingClientRect().width/1040;
  scale=unit*ratio;
  field=new ContourField({worldSize:{width:w,height:h},palette:{ridge:[217,226,207],line:'74,105,87'},
    relief(x,y){
      const dx=x-w/2,dy=y-h/2,angle=Math.atan2(dy,dx);
      const lake=Math.hypot(dx,dy)-unit*(420+38*Math.sin(3*angle)+22*Math.cos(6*angle));
      const cut=w>h?dy+Math.sin(dx/115)*76-dx*.29:dx+Math.sin(dy/120)*65;
      const arm=Math.abs(cut)-54-26*Math.cos((dx+dy)/91);
      const d=Math.min(lake,arm)-Math.max(0,115-Math.abs(arm-lake))**2/460;
      return Math.min(179,Math.max(-340,d*.67+12*Math.sin(x/178+y/104)));
    }});
  engraving=new ContourPainting(field,1.25);engraving.prepare();
  paintPaper(0);
  const a=base.getContext('2d');
  a.setTransform(scale,0,0,scale,base.width/2,base.height/2);
  // A thread winds through the two trains of wheels and under the printing plate.
  a.save();
  if(upright())a.rotate(Math.PI/2);
  for(let i=0;i<2;i++){
    a.rotate(Math.PI);
    a.beginPath();a.moveTo(330,-18);a.bezierCurveTo(661,-167,621,363,1280,235);
    a.strokeStyle=scarlet;a.lineWidth=2.3;a.stroke();
    a.save();a.setLineDash([3,8]);a.translate(0,8);a.strokeStyle=pine;a.lineWidth=1.6;a.stroke();a.restore();
    for(const [x,y,r] of [[621,50,12],[819,231,8],[738,247,4],[685,212,7],[750,199,15],[612,-124,8],[655,-164,4],[733,-106,20]]){
      ring(a,x,y,r,inkBlack);
    }
    for(const [x,y] of [[614,-205],[702,125],[672,-35]]){
      glint(a,x,y,15,scarlet);
    }
    ticks(a,upright()?554:464,0,128,60,10,pine);
    ring(a,upright()?554:464,0,131,null,pine,1.2);
  }
  a.restore();
  ring(a,0,0,449,'#f7f2e3ed',pine,2);
  ring(a,0,0,449,a.createPattern(paperStock,'repeat'));
  ring(a,0,0,438,null,pine,4);
  ticks(a,0,0,432,180,18,pine);
  ring(a,0,0,410,null,pine,1.5);
  ring(a,0,0,281,null,pine,2);
  ring(a,0,0,273,null,pine,1);
  // A separate impression inside the rim lets the contours move through it.
  a.save();a.beginPath();a.arc(0,0,270,0,tau);a.clip();a.clearRect(-276,-276,552,552);a.restore();
  for(let i=0;i<2;i++){
    a.save();if(i)a.scale(-1,1);
    glint(a,337,-76,24,scarlet);
    for(let n=0;n<3;n++)ring(a,306+n*30,-77,3,pine);
    for(const r of [331,340,349]){
      ring(a,0,0,r,null,pine,r===340?3:1.5,.23,1.22);
    }
    glint(a,145,311,15,scarlet);
    screw(a,0,437,9);
    a.restore();
  }
  screw(a,0,-437,9);
}
function paintPaper(t){
  const p=$('paper'),g=p.getContext('2d');
  field.warp.update(still()?null:t);
  g.setTransform(p.width/innerWidth,0,0,p.height/innerHeight,0,0);
  engraving.draw(g);
}
let look={x:-.55,y:.28},last=0,turn=0,pressure=0;
function animate(now=0){
  requestAnimationFrame(animate);
  if(document.hidden||$('splash').open||$('ottisk-stage')||$('cinema').open||now-last<32)return;
  const dt=Math.min(.06,(now-last)/1000);
  last=now;
  const quiet=still(),t=quiet?0:now/1000;
  const active=$('start').matches(':hover,:focus-visible');
  pressure+=((active?1:0)-pressure)*(quiet?1:1-Math.exp(-9*dt));
  if(!quiet)turn+=dt*(.18+pressure*1.35);
  paintPaper(t*.72);
  c.resetTransform();c.clearRect(0,0,art.width,art.height);
  c.drawImage(base,0,0);
  c.setTransform(scale,0,0,scale,art.width/2,art.height/2);
  c.save();
  if(upright())c.rotate(Math.PI/2);
  for(let i=0;i<2;i++){
    c.rotate(Math.PI);
    gear(c,upright()?554:464,0,108,turn,pigments.iron,30);
    gear(c,upright()?671:581,101,60,-turn*30/16+.12,pigments.bronze,16);
    if(!upright())gear(c,351,0,49,-turn*30/14+.16,pigments.bronze,14);
  }
  c.restore();
  c.save();c.rotate(quiet?0:-turn*.52);
  for(const [x,y,r] of [[-194,-96,14],[-172,-149,6],[207,5,21],[172,68,7],[40,-202,6],[-88,-177,9],[130,-145,12],[-209,38,7]]){
    ring(c,x,y,r,inkBlack);
  }
  c.restore();
  c.save();
  c.beginPath();c.arc(0,0,270,0,tau);c.clip();
  c.translate(0,-39+Math.sin(t*1.8)*10+pressure*29);
  c.scale(1+pressure*.08,1-pressure*.11);
  const face=quiet?{x:-.45,y:.35}:active?{x:0,y:1}:look;
  droplet(c,0,0,114,face,t);
  c.restore();
  // Red handle, carried by a pair of articulated rods.
  const metal=active?'#90311f':pressInk;
  for(const s of [-1,1]){
    const x=s*350,y=0;
    line(c,x,y,232*s,195,pine,9);
    line(c,x,y,232*s,195,parchment,4);
    screw(c,x,y,15);
  }
  box(c,-253,129,506,132,66,parchment,metal,4);
  box(c,-245,137,490,116,58,metal);
  for(const s of [-1,1])glint(c,s*190,195,18,parchment);
}
window.addEventListener('pointermove',e=>{
  const x=e.clientX-innerWidth/2,y=e.clientY-innerHeight/2+39*unit;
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
