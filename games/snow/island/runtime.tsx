import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AnimatedAdventureKnopik} from '../go/app/knopik-adventure-art';
import {PortActor,drawPortActorShadow} from './actor-visual';
import {snowKnopikArtwork} from '../src/snow-knopik-art';
import {Icon,Vitality} from '../lab/pixel-ui';
import {StickFace} from '../go/app/game-movement-stick';
import {IslandControls,type Command} from './controls';
import {IslandSession} from './session';
import {drawWorld,drawForegroundProps,drawMap,districtAt,districtName,fieldNoteHint,fieldNoteEntries,FIELD_NOTE_COUNT} from './world';
import {missionEpisode,drawMission} from './missions';
import {drawCombat} from './combat';
import {KordaAudio} from './spatial-audio';
import {islandSoundOcclusion} from './world-geo.mjs';
import './style.css';
import './korda-map.css';
const Body=memo(()=> <AnimatedAdventureKnopik artwork={snowKnopikArtwork}/>);
type Panel=null|'pause'|'map'|'skills'|'journal';
const keyNames={interact:'Действие',attack:'Лапа',roll:'Кувырок',pulse:'Импульс',buggy:'Багги'};
function CommandIcon({command}:{command:Command}){
 if(command==='roll'||command==='attack'||command==='interact')return <Icon name={command==='attack'?'melee':command==='interact'?'goal':'roll'}/>;
 return <svg className="glyph" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges">
   <path d={command==='pulse'?'M1 7h3V5h2v5h1V2h2v10h1V6h2v2h3v2h-4V9h-1v5H7v-2H5V9H4v1H1Z':'M3 2h10v2h1v3h1v7h-3v-2H4v2H1V7h1V4h1zM4 4v3h8V4ZM3 8v2h2V8zm8 0v2h2V8z'}/>
 </svg>;
}
const codes={interact:'E',attack:'J',roll:'Q',pulse:'R',buggy:'B'};
export function IslandGame({session:s,onSnow,onReplayPassage,onSoundChange,soundEnabled=true}:{
 session:IslandSession,onSnow:()=>void,onReplayPassage:()=>void,onSoundChange:(sound:boolean)=>void,soundEnabled?:boolean
}){
 const ref=useRef<HTMLCanvasElement>(null),foreground=useRef<HTMLCanvasElement>(null),actor=useRef<SVGSVGElement>(null),map=useRef<HTMLCanvasElement>(null),stick=useRef<HTMLButtonElement>(null),holder=useRef<HTMLDivElement>(null);
 const [input]=useState(()=>new IslandControls()),[panel,panelState]=useState<Panel>(null),muted=!soundEnabled;
 const [revision,tick]=useState(0),lastHud=useRef(''),objectivePreview=useRef({key:'',until:0}),[audio]=useState(()=>new KordaAudio()),quiet=useRef(muted);
 const active=useRef<Panel>(null),dialog=useRef<HTMLDialogElement>(null),savedFocus=useRef<HTMLElement|null>(null);
 const open=(v:Panel)=>{if(v&&!active.current)savedFocus.current=document.activeElement as HTMLElement;active.current=v;s.paused=!!v;input.clear();panelState(v);audio.pause(!!v||document.hidden);if(v){s.flush();}else {resumeSound();requestAnimationFrame(()=>savedFocus.current?.isConnected?savedFocus.current.focus({preventScroll:true}):holder.current?.focus());}};
 const syncAudio=()=>{const p=s.player;
  const onBoat=s.mission.stage==='raft'||s.mission.ride>0;
  audio.update({x:p.x,y:p.y,time:s.time,riding:s.buggy.riding,moving:s.moving,immersion:s.surface.immersion,
   speed:s.soundSpeed,wetFeet:s.surface.wetFeet,onBoat,outdoors:onBoat||!missionEpisode(s.mission),occluders:islandSoundOcclusion(p.x,p.y)});
 };
 const resumeSound=()=>{if(quiet.current||document.hidden||active.current)return;audio.pause(false);audio.start();syncAudio();};
 const changeSoundMuted=(next:boolean)=>{quiet.current=next;audio.mute(next);onSoundChange(!next);if(!next)resumeSound();};
 useEffect(()=>{quiet.current=muted;audio.mute(muted);},[audio,muted]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(panel){if(!d.open)d.showModal();d.scrollTop=0;d.querySelector<HTMLButtonElement>('.kd-bar button')?.focus({preventScroll:true});}else if(d.open)d.close();},[panel]);
 useEffect(()=>{
   const c=ref.current!,g=c.getContext('2d')!,front=foreground.current!,fg=front.getContext('2d')!,hero=new PortActor(actor.current!),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   let id=0,time=0,lag=0,cx=s.player.x,cy=s.player.y,width=0,height=0,walkingZoom=1,rideScale=s.buggy.riding?.78:1,zoom=1,rasterX=1,rasterY=1,prevHUD=-1e4,prevAudio=-1e4,rigTime=0,paintedPause=false;
   const resize=()=>{
     paintedPause=false;
     width=Math.max(1,c.clientWidth);height=Math.max(1,c.clientHeight);
     // Keep the beach's close camera and deliberately coarse Canvas sampling.
     // The touch UI and collision coordinates remain in their original spaces.
     walkingZoom=Math.min(1.82,Math.max(1.03,Math.min(width/269,height/298)));
     zoom=walkingZoom*rideScale;
     const pixel=Math.min(2.5,Math.max(1.85,Math.min(width/390,height/288)));
     front.width=c.width=Math.max(1,Math.round(width/pixel));front.height=c.height=Math.max(1,Math.round(height/pixel));
     rasterX=c.width/width;rasterY=c.height/height;
     g.imageSmoothingEnabled=fg.imageSmoothingEnabled=false;
   };
   s.mobile=matchMedia("(pointer:coarse)").matches;s.visible=(x,y)=>Math.abs(x-cx)<width/(2*zoom)+12&&Math.abs(y-cy)<height/(2*.72*zoom)+12;resize();const observer=new ResizeObserver(resize);observer.observe(c);
   const clear=()=>{input.clear();stick.current?.style.removeProperty('--stick');};
   const hide=()=>{clear();lag=0;time=0;if(!active.current)open('pause');};
   const flush=()=>s.flush();const vis=()=>{if(document.hidden)hide();};
   const key=(e:KeyboardEvent)=>{
     if(input.filterKeyboardEvent(e))return;
     const pane:Record<string,Panel>={KeyM:'map',KeyK:'skills',KeyL:'journal',KeyP:'pause',Escape:'pause'};
     if(Object.hasOwn(pane,e.code)){e.preventDefault();if(!e.repeat)open(e.code==='Escape'&&active.current||pane[e.code]===active.current?null:pane[e.code]);return;}
     const vehicleBrake=e.code==='Space'&&s.buggy.riding;
     if(active.current||!vehicleBrake&&(e.target as HTMLElement)?.closest('button')&&['Space','Enter'].includes(e.code))return;
     if(input.key(e.code,true,e.repeat)){e.preventDefault();resumeSound();}
   };
   const io=(event:PointerEvent)=>{input.releasePedal(event.pointerId);if(input.thumb===event.pointerId){input.release(event.pointerId);stick.current?.style.removeProperty('--stick');}};
   // Touch pointer-down may precede the browser's user activation. Leave the game
   // control edge there, and unlock Web Audio on the corresponding touch release.
   const touchAudio=()=>resumeSound();const element=holder.current!;
   element.addEventListener('touchend',touchAudio,{capture:true,passive:true});
   element.addEventListener('pointerup',touchAudio,true);
   window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',hide);window.addEventListener('pagehide',flush);
   window.addEventListener('pointerup',io);window.addEventListener('pointercancel',io);document.addEventListener('visibilitychange',vis);
   s.audio=(kind,x=s.player.x,y=s.player.y)=>{if(!quiet.current&&!document.hidden)audio.play(kind,x,y);};
   const frame=(now:number)=>{id=requestAnimationFrame(frame);const dt=time?Math.min(.075,Math.max(0,(now-time)/1000)):0;time=now;if(document.hidden)return;
    if(s.paused&&paintedPause)return;paintedPause=s.paused;
    if(!quiet.current&&now-prevAudio>49){prevAudio=now;syncAudio();}
    if(!s.paused){lag+=dt;while(lag>=1/120){const riding=s.buggy.riding;s.step(input.sample(),1/120);if(riding&&!s.buggy.riding)input.clearPedals();lag-=1/120;}}
    // The beach zooms out to .78 in the buggy. Ease both directions without resizing the raster.
    const targetScale=s.buggy.riding?.78:1;
    rideScale=reduced?targetScale:targetScale+(rideScale-targetScale)*Math.exp(-dt*12);
    zoom=walkingZoom*rideScale;
    const vw=width/zoom,vh=height/(zoom*.72);
    if(Math.hypot(s.player.x-cx,s.player.y-cy)>500){cx=s.player.x;cy=s.player.y;}
    const f=reduced?1:1-Math.exp(-dt*12);cx+=(s.player.x-cx)*f;cy+=(s.player.y-cy)*f;
    const left=cx-vw/2,top=cy-vh*.53,view={left,top,right:left+vw,bottom:top+vh,time:s.time};
    g.setTransform(rasterX,0,0,rasterY,0,0);g.fillStyle='#194e58';g.fillRect(0,0,width,height);g.scale(zoom,zoom*.72);g.translate(-left,-top);
    g.save();drawWorld(g,view,s,true);g.restore();
    g.save();drawMission(g,s.mission,view,s);g.restore();
    if(missionEpisode(s.mission)){g.save();drawPortActorShadow(g,s);g.restore();}
    g.save();drawCombat(g,s.combat,view,s);g.restore();
    // A small pennant marks the objective itself; the compass points off screen.
    const dest=s.target;
    if(dest&&Number.isFinite(dest.x)){g.save();g.translate(dest.x,dest.y-12);g.scale(1,1/.72);g.strokeStyle='#072c37';g.lineWidth=3;g.fillStyle='#ffd377';g.beginPath();g.moveTo(-2,0);g.lineTo(-2,-24);g.lineTo(13,-19);g.lineTo(0,-14);g.closePath();g.fill();g.stroke();g.restore();}
    const p=s.player;
    hero.place(s,left,top,zoom);
    if(now-rigTime>=1000/40){rigTime=now;hero.paint(s,reduced);}
    fg.setTransform(1,0,0,1,0,0);fg.clearRect(0,0,front.width,front.height);
    fg.setTransform(rasterX,0,0,rasterY,0,0);fg.scale(zoom,zoom*.72);fg.translate(-left,-top);
    fg.save();drawForegroundProps(fg,view,s);fg.restore();
    if(now-prevHUD>100){prevHUD=now;
      if(objectivePreview.current.key!==s.hud.objective)objectivePreview.current={key:s.hud.objective,until:s.time+6};
      const key=JSON.stringify([s.time<objectivePreview.current.until,fieldNoteHint(s),s.hud,s.cv.hp,s.cv.points,s.cv.assist,s.cv.prompt,s.cv.urgentPrompt,s.cv.pulseReady,s.cv.skills,s.vehicle(),s.buggy.riding,s.swim.swimming,s.notice,s.time<s.toastUntil?s.toast:'',Math.round(p.x/14),Math.round(p.y/14)]);
      if(key!==lastHud.current){lastHud.current=key;tick(n=>n+1);}}
   };
   s.paused=false;s.flush();id=requestAnimationFrame(frame);
   return()=>{hero.dispose();cancelAnimationFrame(id);window.removeEventListener('pagehide',flush);observer.disconnect();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('pointerup',io);window.removeEventListener('pointercancel',io);window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',vis);element.removeEventListener('touchend',touchAudio,true);element.removeEventListener('pointerup',touchAudio,true);s.flush();audio.dispose();s.audio=null;clear();};
 },[s,input,audio]);
 useLayoutEffect(()=>{if(panel!=='map'||!map.current)return;const c=map.current;const render=()=>{const r=c.getBoundingClientRect();if(!r.width||!r.height)return;c.width=Math.round(r.width*1.5);c.height=Math.round(r.height*1.5);const g=c.getContext('2d');if(!g)return;g.setTransform(1.5,0,0,1.5,0,0);drawMap(g,r.width,r.height,s);};render();const ro=new ResizeObserver(render);ro.observe(c);return()=>ro.disconnect();},[panel,s]);
 const st=(e:React.PointerEvent<HTMLButtonElement>,start=false)=>{
   const b=e.currentTarget,r=b.getBoundingClientRect(),radius=r.width*.36;
   if(start){if(input.thumb!==-1||e.button!==0)return;e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch{return;}resumeSound();}
   const x=e.clientX-r.left-r.width/2,y=s.buggy.riding?0:e.clientY-r.top-r.height/2,travel=Math.hypot(x,y);
   input.stick(e.pointerId,travel>5?x/radius:0,travel>5?y/radius:0,start);
   b.style.setProperty('--stick','translate('+input.x*radius+'px,'+input.y*radius+'px)');
 };
 const endStick=(e:React.PointerEvent<HTMLButtonElement>)=>{
   if(input.thumb!==e.pointerId)return;input.release(e.pointerId);e.currentTarget.style.removeProperty('--stick');
 };
 const action=(a:Command)=>{
   resumeSound();if(!s.swim.swimming)input.edges.add(a);
 };
 const beginPedal=(kind:'gas'|'reverse'|'brake',e:React.PointerEvent<HTMLButtonElement>)=>{
   if(e.button!==0||!s.buggy.riding)return;e.preventDefault();
   try{e.currentTarget.setPointerCapture(e.pointerId);}catch{return;}
   input.pedal(kind,e.pointerId);resumeSound();
 };
 const endPedal=(e:React.PointerEvent<HTMLButtonElement>)=>input.releasePedal(e.pointerId);
 const hud=s.hud,cv=s.cv,dest=hud.target,dx=dest?dest.x-s.player.x:0,dy=dest?dest.y-s.player.y:0,meters=Math.round(Math.hypot(dx,dy)/12),district=districtName(districtAt(s.player.x,s.player.y));
 const notice=s.time<s.toastUntil?s.toast:'';const field=fieldNoteHint(s);
 const bearing=['восток','юго-восток','юг','юго-запад','запад','северо-запад','север','северо-восток'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
 const goalPlace=dest?districtName(districtAt(dest.x,dest.y)):'';
 const pulseHint=!!hud.prompt&&(/импульс/i.test(hud.prompt)||s.mission.stage==='gateA'||s.mission.stage==='gateB');
 const command=s.swim.swimming?null:pulseHint?'pulse':hud.prompt||field?'interact':null;
 const cue=(hud.prompt||field||cv.prompt||'').replace(/\s*· R$/,'');
 const urgent=cv.urgentPrompt?cv.prompt:'';
 // One instruction on approach. At a mission target the action goes into the same
 // journal strip, not another banner; full objective stays inside the journal.
 const localMission=!!hud.prompt&&!!command;
 const routeText=localMission?cue:hud.objective;
 const revealObjective=localMission||s.time<objectivePreview.current.until;
 const extraCue=localMission?'':cue;
 // The gold lower-right control remains the beach paw; the island's real
 // actions use spare slots rather than pretending to jump, throw, or shoot.
 const slots:{a:Command;id:string;when:boolean}[]=[
   {a:'attack',id:'fire',when:!s.buggy.riding},
   {a:'roll',id:'roll',when:!s.buggy.riding},
   {a:'interact',id:'kd-use',when:!s.buggy.riding},
   {a:'pulse',id:'kd-echo',when:hud.milestones>0&&!s.buggy.riding},
 ];
 const vehicleLabel=s.buggy.riding?'Выйти из багги':'Сесть в багги';
 const recent=s.log.filter(x=>x!==hud.journal).slice(-5).reverse();
 return <main className="korda" ref={holder} aria-label="Knopik SNOW: остров Корда" tabIndex={-1} data-chapter={hud.chapter} data-swimming={s.swim.swimming}>
 <canvas ref={ref} className="kd-world" aria-label="Остров Корда"/>
 <svg ref={actor} className="kd-actor" viewBox="-54 -96 108 115" aria-hidden="true" shapeRendering="crispEdges"><g data-body=""><Body/></g></svg>
 <canvas ref={foreground} className="kd-world kd-foreground" aria-hidden="true"/>
 <div id="hud" data-slot="paw" data-driving={s.buggy.riding} data-mute={muted} inert={!!panel}>
 <Vitality hp={Math.max(0,Math.min(3,cv.hp))}/>
 <nav id="tools" aria-label="Инструменты">
   <button type="button" className="tool" aria-label={muted?'Включить звук':'Выключить звук'} aria-pressed={!muted} onClick={()=>changeSoundMuted(!muted)}><Icon name="sound"/><Icon name="mute"/></button>
   <button type="button" className="tool" title="Пауза · Esc" aria-label="Пауза" onClick={()=>open('pause')}><Icon name="pause"/></button>
 </nav>
 <div className="kd-route">
   <button type="button" className="kd-read-goal" data-at-goal={localMission||undefined} data-compact={!revealObjective||undefined} aria-label={'Открыть путевой журнал: '+routeText} title={routeText+' · Журнал · L'} onClick={()=>open('journal')}>
     <Icon name="book"/>{revealObjective&&<strong>{routeText}</strong>}
   </button>
   <button type="button" className="kd-map-link" aria-label={'Карта острова'+(dest?': '+dest.label+', '+meters+' м':'' )} title="Карта острова · M" onClick={()=>open('map')}>
     {dest&&meters>3?<span className="kd-bearing"><svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges" style={{transform:'rotate('+Math.atan2(dy*.72,dx)+'rad)'}}><path fill="currentColor" d="M1 1h2v1h2v1h2v1h2v1h2v2H9v1H7v1H5v1H3v1H1l3-5Z"/></svg>{meters} м</span>:<svg className="glyph" viewBox="0 0 12 12" aria-hidden="true" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges"><path d="M0 3h2V2h2v1h2v1h2V3h2V2h2v8h-2v1H8v1H6v-1H4v-1H2v1H0ZM1 4v5h1V8h1V3H2v1Zm4 0v5h1v1h1V5H6V4Zm4 1v5h1V9h1V4h-1v1Z"/></svg>}
   </button>
 </div>
 <div className="kd-word" role="status">{urgent||notice||(extraCue&&<>{command&&<kbd className="kd-cue-key">{codes[command]}</kbd>}{extraCue}</>)}</div>
 {s.vehicle()&&<button type="button" id="ride" className="kd-buggy" disabled={s.swim.swimming} onClick={()=>action('buggy')}><kbd>B</kbd><span>{vehicleLabel}</span></button>}
 {command&&!s.buggy.riding&&<button type="button" className="kd-desktop-action primary" onClick={()=>action(command)}><kbd>{codes[command]}</kbd>{cue}</button>}
 {command==='interact'&&s.buggy.riding&&<button type="button" className="kd-vehicle-action primary" onClick={()=>action('interact')}><Icon name="goal"/>{cue}</button>}
 <footer id="touch" aria-label="Управление касанием">
   <button type="button" id="move" className="pad kd-stick" ref={stick} aria-label={s.buggy.riding?"Руль: влево или вправо":"Джойстик движения"} onPointerDown={e=>st(e,true)} onPointerMove={e=>{if(input.thumb===e.pointerId)st(e)}} onPointerUp={endStick} onPointerCancel={endStick} onLostPointerCapture={endStick}><StickFace/></button>
   {s.buggy.riding&&<>
     <button id="brake" type="button" aria-label="Тормоз" onPointerDown={e=>beginPedal('brake',e)} onPointerUp={endPedal} onPointerCancel={endPedal} onLostPointerCapture={endPedal}>Тормоз</button>
     <button id="fire" type="button" aria-label="Газ" onPointerDown={e=>beginPedal('gas',e)} onPointerUp={endPedal} onPointerCancel={endPedal} onLostPointerCapture={endPedal}/>
     <button id="reverse" type="button" aria-label="Реверс" onPointerDown={e=>beginPedal('reverse',e)} onPointerUp={endPedal} onPointerCancel={endPedal} onLostPointerCapture={endPedal}>Реверс</button>
   </>}
   {slots.filter(({when})=>when).map(({a,id})=>{
     const title=a==='buggy'?vehicleLabel:keyNames[a],localized=a===command&&cue||title;
     return <button key={a} type="button" id={id} className={'kd-act kd-'+a} disabled={s.swim.swimming} data-context={a===command||undefined}
      data-cooling={a==='pulse'&&!cv.pulseReady||a==='roll'&&!cv.rollReady||undefined}
      aria-label={title} aria-description={localized===title?undefined:localized} title={localized+' · '+codes[a]}
      onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();action(a);}}
      onClick={e=>{if(e.detail===0)action(a);}}><CommandIcon command={a}/>
      {a==='pulse'&&!cv.pulseReady&&<small className="kd-seconds">{Math.ceil(cv.pulseSeconds)}с</small>}
     </button>;
   })}
 </footer>
 </div>
 <dialog ref={dialog} className="kd-sheet" onCancel={e=>{e.preventDefault();open(null);}} aria-labelledby="kd-panel-title"><article><div className="kd-bar"><small>ПУТЕВОЙ ЖУРНАЛ / КОРДА</small><button aria-label="Закрыть" onClick={()=>open(null)}>×</button></div>
 {panel==='map'?<><h2 id="kd-panel-title">Карта острова</h2><canvas ref={map} className="kd-map" role="img" aria-label="Схема острова Корда: тропы, мосты и районы"/><dl className="kd-legend"><div><dt><i className="kd-dot"/>Ты здесь</dt><dd>{district}</dd></div>{dest&&<div><dt><i className="kd-diamond"/>Цель</dt><dd>{dest.label}<small>{meters<=4?'Рядом':goalPlace+' · '+meters+' м · '+bearing}</small></dd></div>}</dl><button className="kd-inline" onClick={()=>open('journal')}>Прочитать задачу в журнале ›</button></>:
 panel==='skills'?<><h2 id="kd-panel-title">Навыки Кнопика</h2><p>Свободные метки: {cv.points}. Метки дают за сюжетные открытия.</p><div className="kd-skills">{cv.skills.map(x=><button disabled={x.owned||!cv.points||x.available===false} key={x.id} onClick={()=>{s.skill(x.id);tick(n=>n+1);}}><b>{x.owned?'✓ ':''}{x.name}</b><span>{x.label}</span></button>)}</div><button onClick={()=>{s.respec();tick(n=>n+1)}}>Перераспределить метки</button></>:
 panel==='journal'?<><h2 id="kd-panel-title">{hud.title}</h2><p>{district} · {hud.objective}</p><ol>{(Array.isArray(hud.journal)?hud.journal:[]).filter((x:any)=>typeof x==='string').map((x:string,i:number)=><li key={i}>{x}</li>)}</ol>{typeof hud.journal==='string'&&hud.journal&&<p>{hud.journal}</p>}<p>Полевые записи: {s.notes.size} / {FIELD_NOTE_COUNT}</p>{fieldNoteEntries(s.notes).map(n=><p key={n.title}><b>{n.title}.</b> {n.text}</p>)}{!!recent.length&&<details className="kd-history"><summary>Недавние реплики · {recent.length}</summary>{recent.map((x,i)=><p key={i}>{x}</p>)}</details>}</>:
 <><h2 id="kd-panel-title">Последний четверг</h2><p>{hud.objective}</p><button className="kd-primary" onClick={()=>open(null)}>Продолжить</button><button onClick={()=>open('journal')}>Прочитать журнал</button><button onClick={()=>open('map')}>Карта острова</button><button onClick={()=>open('skills')}>Навыки · {cv.points}</button>{missionEpisode(s.mission)&&<button onClick={()=>{s.exitEpisode();open(null);}}>Покинуть эпизод</button>}<button onClick={()=>{s.assist(!cv.assist);tick(n=>n+1);}}>Помощь в бою: {cv.assist?'вкл.':'выкл.'}</button><button onClick={()=>changeSoundMuted(!muted)}>Звук: {muted?'выкл.':'вкл.'}</button><button onClick={onReplayPassage}>Посмотреть дорогу к Корде</button><button onClick={onSnow}>Вернуться на снежный берег</button>
 <small>WASD или стрелки — движение, Shift — бег. J — лапа, Q — кувырок, R — резонатор, E — действие, B — сесть/выйти из багги. За рулём: W/S — газ и задний ход, A/D — поворот, пробел — тормоз. На телефоне «Газ» едет вперёд, «Реверс» назад. Стик только поворачивает.</small></>}
 {s.notice&&<p role="status">{s.notice}</p>}</article></dialog></main>;
}
