import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AnimatedAdventureKnopik} from '../go/app/knopik-adventure-art';
import {KnopikAnimator} from '../go/app/knopik-adventure-animation';
import {snowKnopikArtwork} from '../src/snow-knopik-art';
import {snowKnopikMotion} from '../src/snow-knopik-motion';
import {IslandControls,type Command} from './controls';
import {IslandSession} from './session';
import {drawWorld,drawMap,districtAt,districtName,fieldNoteHint,fieldNoteEntries,FIELD_NOTE_COUNT} from './world';
import {missionEpisode,drawMission} from './missions';
import {drawCombat} from './combat';
import './style.css';
const Body=memo(()=> <AnimatedAdventureKnopik artwork={snowKnopikArtwork}/>);
type Panel=null|'pause'|'map'|'skills'|'journal';
const keyNames={interact:'Действие',attack:'Лапа',roll:'Кувырок',pulse:'Импульс',buggy:'Багги'};
const signs={interact:'◇',attack:'✦',roll:'↷',pulse:'◎',buggy:'▰'};
const codes={interact:'E',attack:'J',roll:'Q',pulse:'R',buggy:'B'};
export function IslandGame({session:s,onSnow,soundEnabled=true}:{session:IslandSession,onSnow:()=>void,soundEnabled?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),actor=useRef<SVGSVGElement>(null),map=useRef<HTMLCanvasElement>(null),stick=useRef<HTMLButtonElement>(null),holder=useRef<HTMLDivElement>(null);
 const [input]=useState(()=>new IslandControls()),[panel,panelState]=useState<Panel>(null),[muted,setMuted]=useState(!soundEnabled);
 const [revision,tick]=useState(0),lastHud=useRef(''),sound=useRef<HTMLAudioElement|null>(null),sample=useRef<Record<string,HTMLAudioElement>>({}),quiet=useRef(muted);
 const active=useRef<Panel>(null),dialog=useRef<HTMLDialogElement>(null),savedFocus=useRef<HTMLElement|null>(null);
 const open=(v:Panel)=>{if(v&&!active.current)savedFocus.current=document.activeElement as HTMLElement;active.current=v;s.paused=!!v;input.clear();panelState(v);if(v){s.flush();sound.current?.pause();}else {resumeSound();requestAnimationFrame(()=>savedFocus.current?.isConnected?savedFocus.current.focus({preventScroll:true}):holder.current?.focus());}};
 const url=(id:string)=>(window as any).knopikAudio?.[id]??'./audio/'+id+'.mp3';
 const resumeSound=()=>{if(quiet.current||document.hidden||active.current)return;if(!sound.current){sound.current=new Audio(url('waves'));sound.current.volume=.10;sound.current.loop=true;}sound.current.play().catch(()=>{});};
 useEffect(()=>{quiet.current=muted;if(muted)sound.current?.pause();else resumeSound();},[muted]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(panel){if(!d.open)d.showModal();d.scrollTop=0;d.querySelector<HTMLButtonElement>('.kd-bar button')?.focus({preventScroll:true});}else if(d.open)d.close();},[panel]);
 useEffect(()=>{
   const c=ref.current!,g=c.getContext('2d')!,rig=new KnopikAnimator(actor.current,snowKnopikMotion),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   let id=0,time=0,lag=0,cx=s.player.x,cy=s.player.y,width=0,height=0,zoom=1,dpr=1,prevHUD=-1e4,played=0,rigTime=0,paintedPause=false;
   const resize=()=>{paintedPause=false;width=c.clientWidth;height=c.clientHeight;dpr=Math.max(1,Math.min(1.75,devicePixelRatio||1));zoom=Math.min(1.25,Math.max(.63,Math.min(width/780,height/490)));c.width=Math.round(width*dpr);c.height=Math.round(height*dpr);};
   s.mobile=matchMedia("(pointer:coarse)").matches;s.visible=(x,y)=>Math.abs(x-cx)<width/(2*zoom)+12&&Math.abs(y-cy)<height/(2*.72*zoom)+12;resize();const observer=new ResizeObserver(resize);observer.observe(c);
   const clear=()=>{input.clear();stick.current?.style.setProperty('--dx','0px');stick.current?.style.setProperty('--dy','0px');};
   const hide=()=>{clear();lag=0;time=0;if(!active.current)open('pause');};
   const flush=()=>s.flush();const vis=()=>{if(document.hidden)hide();};
   const key=(e:KeyboardEvent)=>{if(e.metaKey||e.altKey||e.ctrlKey)return;if(e.type==='keyup'){input.key(e.code,false);return;}
     const pane:Record<string,Panel>={KeyM:'map',KeyK:'skills',KeyL:'journal',KeyP:'pause',Escape:'pause'};
     if(Object.hasOwn(pane,e.code)){e.preventDefault();if(!e.repeat)open(e.code==='Escape'&&active.current||pane[e.code]===active.current?null:pane[e.code]);return;}
     if(active.current||(e.target as HTMLElement)?.closest('button')&&['Space','Enter'].includes(e.code))return;
     if(input.key(e.code,true,e.repeat)){e.preventDefault();resumeSound();}
   };
   const io=(event:PointerEvent)=>{if(input.thumb===event.pointerId){input.release(event.pointerId);stick.current?.style.setProperty('--dx','0px');stick.current?.style.setProperty('--dy','0px');}};
   window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',hide);window.addEventListener('pagehide',flush);
   window.addEventListener('pointerup',io);window.addEventListener('pointercancel',io);document.addEventListener('visibilitychange',vis);
   s.audio=(kind:string)=>{if(quiet.current||document.hidden||s.time-played<.12)return;played=s.time;const id=/pulse|signal/.test(kind)?'tool2':/hit|hurt|punch/.test(kind)?'cracky2':'sand1';try{const fx=sample.current[id]??(sample.current[id]=new Audio(url(id)));fx.volume=.18;fx.currentTime=0;fx.play().catch(()=>{});}catch{}};
   const frame=(now:number)=>{id=requestAnimationFrame(frame);const dt=time?Math.min(.075,Math.max(0,(now-time)/1000)):0;time=now;if(document.hidden)return;
    if(s.paused&&paintedPause)return;paintedPause=s.paused;
    if(!s.paused){lag+=dt;while(lag>=1/120){s.step(input.sample(),1/120);lag-=1/120;}}
    const vw=width/zoom,vh=height/(zoom*.72);
    if(Math.hypot(s.player.x-cx,s.player.y-cy)>500){cx=s.player.x;cy=s.player.y;}
    const f=reduced?1:1-Math.exp(-dt*12);cx+=(s.player.x-cx)*f;cy+=(s.player.y-cy)*f;
    const left=cx-vw/2,top=cy-vh*.53,view={left,top,right:left+vw,bottom:top+vh,time:s.time};
    g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#194e58';g.fillRect(0,0,width,height);g.scale(zoom,zoom*.72);g.translate(-left,-top);
    g.save();drawWorld(g,view,s);g.restore();g.save();drawMission(g,s.mission,view,s);g.restore();g.save();drawCombat(g,s.combat,view,s);g.restore();
    // A small pennant marks the objective itself; the compass points off screen.
    const dest=s.target;
    if(dest&&Number.isFinite(dest.x)){g.save();g.translate(dest.x,dest.y-12);g.scale(1,1/.72);g.strokeStyle='#072c37';g.lineWidth=3;g.fillStyle='#ffd377';g.beginPath();g.moveTo(-2,0);g.lineTo(-2,-24);g.lineTo(13,-19);g.lineTo(0,-14);g.closePath();g.fill();g.stroke();g.restore();}
    const p=s.player,angle=Math.atan2(s.facing.y,s.facing.x);
    actor.current!.style.cssText='left:'+((p.x-left)*zoom)+'px;top:'+((p.y-top)*zoom*.72-(s.buggy.riding?9*zoom:0))+'px;width:'+(77*zoom)+'px;height:'+(82*zoom)+'px';
    if(now-rigTime>=1000/40){rigTime=now;rig.paint({player:{...p,angle,hp:s.cv.hp},area:'apartment',weapon:'fist',checkpoint:1,tutorialOpened:true,moving:s.moving&&!s.buggy.riding,time:s.time,walkDistance:s.distance, movementAngle:angle,punchTime:s.punchTime,punchSerial:s.serial,dodgeTime:s.rollTime,seated:s.buggy.riding},reduced,angle);}
    if(now-prevHUD>100){prevHUD=now;const key=JSON.stringify([fieldNoteHint(s),s.hud,s.cv.hp,s.cv.points,s.cv.assist,s.cv.prompt,s.cv.urgentPrompt,s.cv.pulseReady,s.cv.skills,s.vehicle(),s.buggy.riding,s.notice,s.time<s.toastUntil?s.toast:'',Math.round(p.x/14),Math.round(p.y/14)]);
      if(key!==lastHud.current){lastHud.current=key;tick(n=>n+1);}}
   };
   s.paused=false;s.flush();id=requestAnimationFrame(frame);
   return()=>{cancelAnimationFrame(id);window.removeEventListener('pagehide',flush);observer.disconnect();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('pointerup',io);window.removeEventListener('pointercancel',io);window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',vis);s.flush();sound.current?.pause();Object.values(sample.current).forEach(a=>a.pause());s.audio=null;clear();};
 },[s,input]);
 useLayoutEffect(()=>{if(panel!=='map'||!map.current)return;const c=map.current;const render=()=>{const r=c.getBoundingClientRect();if(!r.width||!r.height)return;c.width=Math.round(r.width*1.5);c.height=Math.round(r.height*1.5);const g=c.getContext('2d');if(!g)return;g.setTransform(1.5,0,0,1.5,0,0);drawMap(g,r.width,r.height,s);};render();const ro=new ResizeObserver(render);ro.observe(c);return()=>ro.disconnect();},[panel,s]);
 const st=(e:React.PointerEvent<HTMLButtonElement>,start=false)=>{const b=e.currentTarget,rect=b.getBoundingClientRect();if(start){if(input.thumb!==-1||e.button!==0)return;try{b.setPointerCapture(e.pointerId);}catch{return;}resumeSound();}input.stick(e.pointerId,(e.clientX-rect.left-rect.width/2)/(rect.width*.36),(e.clientY-rect.top-rect.height/2)/(rect.height*.36),start);b.style.setProperty('--dx',input.x*22+'px');b.style.setProperty('--dy',input.y*22+'px');};
 const hud=s.hud,cv=s.cv,dest=hud.target,dx=dest?dest.x-s.player.x:0,dy=dest?dest.y-s.player.y:0,meters=Math.round(Math.hypot(dx,dy)/12),district=districtName(districtAt(s.player.x,s.player.y));
 const notice=s.time<s.toastUntil?s.toast:'';const field=fieldNoteHint(s);
 const bearing=['восток','юго-восток','юг','юго-запад','запад','северо-запад','север','северо-восток'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
 const goalPlace=dest?districtName(districtAt(dest.x,dest.y)):'';
 const pulseHint=!!hud.prompt&&(/импульс/i.test(hud.prompt)||s.mission.stage==='gateA'||s.mission.stage==='gateB');
 const command=pulseHint?'pulse':hud.prompt||field?'interact':null;
 const cue=(hud.prompt||field||cv.prompt||'').replace(/\s*· R$/,'');
 const urgent=cv.urgentPrompt?cv.prompt:'';
 const verb=command==='interact'&&hud.prompt?hud.prompt.split(' ')[0]:'';
 const recent=s.log.filter(x=>x!==hud.journal).slice(-5).reverse();
 return <main className="korda" ref={holder} aria-label="Knopik SNOW: остров Корда" tabIndex={-1} data-chapter={hud.chapter}>
 <canvas ref={ref} className="kd-world" aria-label="Остров Корда"/>
 <svg ref={actor} className="kd-actor" viewBox="-54 -96 108 115" aria-hidden="true" shapeRendering="crispEdges"><Body/></svg>
 <header className="kd-heading"><span>КОРДА <i/> {district}</span><b>{hud.title}</b><small>{hud.objective}</small><em aria-hidden="true">Журнал ›</em><button className="kd-read-goal" aria-label="Открыть путевой журнал" title="Открыть журнал · L" onClick={()=>open('journal')}/></header>
 <nav className="kd-nav" aria-label="Инструменты"><button onClick={()=>open('map')} title="Карта · M" aria-label="Карта острова">⌖</button><button onClick={()=>open('skills')} title="Навыки · K" aria-label="Навыки">{cv.points>0?'✦⁺':'✦'}</button><button onClick={()=>open('pause')} title="Пауза · P" aria-label="Пауза"><svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true" fill="currentColor"><rect x="2" y="2" width="4" height="14" rx="1"/><rect x="10" y="2" width="4" height="14" rx="1"/></svg></button></nav>
 {dest&&meters>8&&<div className="kd-compass" aria-label={'Цель: '+dest.label}><i style={{transform:'rotate('+Math.atan2(dy*.72,dx)+'rad)'}}>➤</i>{meters} м</div>}
 <div className="kd-hearts" aria-label={'Здоровье '+cv.hp+' из 3'}>{'♥'.repeat(Math.max(0,Math.min(3,cv.hp)))}<span>{'♡'.repeat(Math.max(0,3-cv.hp))}</span></div>
 <div className="kd-word" role="status">{urgent||notice||(cue&&<>{command&&<kbd className="kd-cue-key">{codes[command]}</kbd>}{cue}</>)}</div>
 <footer className="kd-feet"><button className="kd-stick" ref={stick} aria-label="Джойстик движения" onPointerDown={e=>st(e,true)} onPointerMove={e=>{if(input.thumb===e.pointerId)st(e)}} onLostPointerCapture={e=>{input.release(e.pointerId);e.currentTarget.style.setProperty('--dx','0px');e.currentTarget.style.setProperty('--dy','0px');}}><i/></button>
 <div className="kd-actions">{(['roll','attack','pulse','buggy','interact'] as Command[]).filter(a=>a==='buggy'?s.vehicle():a==='pulse'?hud.milestones>0:true).map(a=><button key={a} type="button" className={'kd-act kd-'+a} data-context={a===command||undefined} data-cooling={a==='pulse'&&!cv.pulseReady||a==='roll'&&!cv.rollReady||undefined} aria-label={keyNames[a]} aria-description={a===command?cue:undefined} title={(a===command?cue:keyNames[a])+' · '+codes[a]} onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();resumeSound();input.edges.add(a);}} onClick={e=>{if(e.detail===0)input.edges.add(a);}}><b>{a==='pulse'&&!cv.pulseReady?Math.ceil(cv.pulseSeconds)+'с':signs[a]}</b><span>{a==='interact'&&verb?verb:keyNames[a]}</span><kbd>{codes[a]}</kbd></button>)}</div></footer>
 <dialog ref={dialog} className="kd-sheet" onCancel={e=>{e.preventDefault();open(null);}} aria-labelledby="kd-panel-title"><article><div className="kd-bar"><small>ПУТЕВОЙ ЖУРНАЛ / КОРДА</small><button aria-label="Закрыть" onClick={()=>open(null)}>×</button></div>
 {panel==='map'?<><h2 id="kd-panel-title">Карта острова</h2><canvas ref={map} className="kd-map" role="img" aria-label="Схема острова Корда: тропы, мосты и районы"/><dl className="kd-legend"><div><dt><i className="kd-dot"/>Ты здесь</dt><dd>{district}</dd></div>{dest&&<div><dt><i className="kd-diamond"/>Цель</dt><dd>{dest.label}<small>{meters<=4?'Рядом':goalPlace+' · '+meters+' м · '+bearing}</small></dd></div>}</dl><button className="kd-inline" onClick={()=>open('journal')}>Прочитать задачу в журнале ›</button></>:
 panel==='skills'?<><h2 id="kd-panel-title">Навыки Кнопика</h2><p>Свободные метки: {cv.points}. Метки дают за сюжетные открытия.</p><div className="kd-skills">{cv.skills.map(x=><button disabled={x.owned||!cv.points||x.available===false} key={x.id} onClick={()=>{s.skill(x.id);tick(n=>n+1);}}><b>{x.owned?'✓ ':''}{x.name}</b><span>{x.label}</span></button>)}</div><button onClick={()=>{s.respec();tick(n=>n+1)}}>Перераспределить метки</button></>:
 panel==='journal'?<><h2 id="kd-panel-title">{hud.title}</h2><p>{hud.objective}</p><ol>{(Array.isArray(hud.journal)?hud.journal:[]).filter((x:any)=>typeof x==='string').map((x:string,i:number)=><li key={i}>{x}</li>)}</ol>{typeof hud.journal==='string'&&hud.journal&&<p>{hud.journal}</p>}<p>Полевые записи: {s.notes.size} / {FIELD_NOTE_COUNT}</p>{fieldNoteEntries(s.notes).map(n=><p key={n.title}><b>{n.title}.</b> {n.text}</p>)}{!!recent.length&&<details className="kd-history"><summary>Недавние реплики · {recent.length}</summary>{recent.map((x,i)=><p key={i}>{x}</p>)}</details>}</>:
 <><h2 id="kd-panel-title">Последний четверг</h2><p>{hud.objective}</p><button className="kd-primary" onClick={()=>open(null)}>Продолжить</button><button onClick={()=>open('journal')}>Прочитать журнал</button><button onClick={()=>open('map')}>Карта острова</button><button onClick={()=>open('skills')}>Навыки · {cv.points}</button>{missionEpisode(s.mission)&&<button onClick={()=>{s.exitEpisode();open(null);}}>Покинуть эпизод</button>}<button onClick={()=>{s.assist(!cv.assist);tick(n=>n+1);}}>Помощь в бою: {cv.assist?'вкл.':'выкл.'}</button><button onClick={()=>setMuted(!muted)}>Звук: {muted?'выкл.':'вкл.'}</button><button onClick={onSnow}>Вернуться на снежный берег</button>
 <small>WASD или стрелки — движение, Shift — бег. J — лапа, Q — кувырок, R — резонатор, E — действие, B — багги. На телефоне используйте стик и кнопки.</small></>}
 {s.notice&&<p role="status">{s.notice}</p>}</article></dialog></main>;
}
