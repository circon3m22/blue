import {useEffect,useRef,useState} from 'react';
import {PassageActor,passagePlayer} from './passage-actor';
import {Icon} from '../lab/pixel-ui';
import {drawPassageWinter} from './passage-winter';
import {drawPassageSea} from './passage-sea';
import './passage.css';

const shots=[
 {time:7.1,place:'СЕВЕРНЫЙ ПЕРЕВАЛ',title:'Последний автобус',caption:'Последний рейс до порта. Успел!'},
 {time:5.2,place:'НОЧНОЙ РЕЙС',title:'Дорога к морю',caption:'Скебоб по рации · «Жду у третьего причала. Везём лекарства на Корду». '},
 {time:6.4,place:'СЕВЕРНЫЙ ПОРТ',title:'На борт «Четверга»',caption:'«Трап качается, Кнопик! Держись за поручень». '},
 {time:7,place:'ШЕСТОЙ ДЕНЬ В ОКЕАНЕ',title:'Шторм у Корды',caption:'Скебоб · «Маяк погас! Дальше рифы. На шлюпке пройдёшь, а я останусь с грузом». '},
 {time:8,place:'КОРДА  ·  ЮЖНАЯ БУХТА',title:'Высадка',caption:'«На пляже красный багги. Как выберешься на берег, ответь по рации!»'},
] as const;
const last=shots.length-1;
const starts=shots.map((_,i)=>shots.slice(0,i).reduce((a,c)=>a+c.time,0));
const end=starts.at(-1)!+shots.at(-1)!.time;
export function Passage({land,soundEnabled=true,replay=false}:{land:()=>void;soundEnabled?:boolean;replay?:boolean}){
 const frame=useRef<HTMLCanvasElement>(null),line=useRef<HTMLDivElement>(null),done=useRef(false);
 const overlay=useRef<HTMLCanvasElement>(null),actor=useRef<SVGGElement>(null);
 const forward=useRef(false);
 const [shot,setShot]=useState(0);
 const leave=()=>{if(!done.current){done.current=true;land();}};
 useEffect(()=>{
  const g=frame.current?.getContext('2d');if(!g)return;
  const front=overlay.current?.getContext('2d'),body=actor.current;
  if(!front||!body)return;
  const player=passagePlayer(body);
  const paint=(i:number,t:number)=>{
    front.clearRect(0,0,front.canvas.width,front.canvas.height);
    body.style.display=i===1||i===3?'none':'';
    if(i<2)drawPassageWinter(g,i,t,front,player);
    else drawPassageSea(g,i,t,front,player);
  };
  const size=()=>{
    const ratio=innerWidth/innerHeight;
    g.canvas.width=Math.min(920,Math.max(284,Math.round(334*ratio)));
    g.canvas.height=Math.round(g.canvas.width/ratio);
    front.canvas.width=g.canvas.width;front.canvas.height=g.canvas.height;
    g.imageSmoothingEnabled=front.imageSmoothingEnabled=false;
    body.ownerSVGElement!.setAttribute('viewBox',`0 0 ${g.canvas.width} ${g.canvas.height}`);
  };
  size();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const audio=(id:string,loop=true)=>{const a=new Audio((window as Window&{knopikAudio?:Record<string,string>}).knopikAudio?.[id]??'./audio/'+id+'.mp3');
   a.loop=loop;a.preload='auto';a.volume=0;if(!loop)return a;
   try{void a.play().catch(()=>{});}catch{/* Silent until the next in-game gesture. */}
   return a;
  };
  const wind=soundEnabled?audio('wind'):undefined,sea=soundEnabled?audio('waves'):undefined;
  const cues:[number,number,string,number,number][]=[
   [0,2.88,'tool1',.3,.73],[0,3.54,'snow2',.14,.93],[0,4.62,'tool3',.32,.82],
   [2,.72,'gull2',.14,.94],[2,5.26,'choppy1',.25,.75],
   [3,1.27,'splash3',.32,.72],[3,3.85,'splash1',.32,.71],
   [4,.54,'gull1',.12,1],[4,1.64,'splash2',.11,.9],[4,3.21,'splash4',.13,1],
   [4,4.78,'splash2',.16,.9],[4,6.35,'splash5',.17,.98]
  ];
  const clips=new Map<string,HTMLAudioElement>();
  if(soundEnabled)for(const [,,name] of cues)if(!clips.has(name))clips.set(name,audio(name,false));
  let lastCue=-1;
  let id=0,previous=0,time=0,index=0,lastPaint=-1e4;
  const draw=(now:number)=>{
   if(done.current)return;
   id=requestAnimationFrame(draw);
   if(document.hidden){previous=0;return;}
   if(previous)time+=Math.min(.10,(now-previous)/1000);
   previous=now;
   if(forward.current){
     forward.current=false;
     if(index===last){leave();return}
     time=starts[index+1];
   }
   if(time>=end){leave();return;}
   while(index<shots.length-1&&time>=starts[index+1]){index++;setShot(index);lastPaint=-1e4;}
   if(line.current)line.current.style.setProperty('--film-time',String(time/end));
   const dt=time-starts[index];
   if(now-lastPaint>=32){
    if(wind&&sea){
     const x=Math.max(0,Math.min(1,(time-starts[2]+.55)/1.1)),quiet=Math.max(0,Math.min(1,time/.65,(end-time)/.8));
     const gale=Math.max(0,Math.min(1,time-starts[3]+.5,end-time+.5));
     wind.volume=quiet*((1-x)*(index===0?.14:.053)+.26*gale);
     sea.volume=x*quiet*((index===last?.15:.19)+.17*gale);
     for(const [i,at,name,level,rate] of cues){
       if(index!==i||dt<at||lastCue>=starts[i]+at)continue;
       const fx=clips.get(name)!;fx.volume=level;fx.playbackRate=rate;fx.currentTime=0;
       void fx.play().catch(()=>{});
     }
     lastCue=time;
    }
    const staticFrame=Boolean(reduced&&lastPaint!==-1e4);
    if(!staticFrame)paint(index,reduced?1.4:dt);
    const fade=Math.max(0,1-Math.min(dt,shots[index].time-dt)/.35);
    if(!reduced&&fade>0){front.fillStyle='rgba(9,14,32,'+fade+')';front.fillRect(0,0,g.canvas.width,g.canvas.height)}
    lastPaint=now;
   }
  };
  const resize=()=>{size();lastPaint=-1e4};
  window.addEventListener('resize',resize);
  const vis=()=>{if(document.hidden){previous=0;wind?.pause();sea?.pause();for(const fx of clips.values())fx.pause();}else{
   if(wind)void wind.play().catch(()=>{});if(sea)void sea.play().catch(()=>{});
  }};
  const key=(e:KeyboardEvent)=>{if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&['KeyE','Space','Escape','Enter'].includes(e.code)){e.preventDefault();forward.current=e.code!=='Escape';if(!forward.current)leave();}};
  document.addEventListener('visibilitychange',vis);window.addEventListener('keydown',key);
  paint(0,reduced?1.4:0);id=requestAnimationFrame(draw);
  return()=>{window.removeEventListener('resize',resize);cancelAnimationFrame(id);document.removeEventListener('visibilitychange',vis);window.removeEventListener('keydown',key);
   for(const a of [wind,sea,...clips.values()])if(a){a.pause();a.removeAttribute('src');a.load();}
  };
 },[land,soundEnabled]);
 const s=shots[shot];
 return <section className="kd-passage" aria-label="Дорога к Корде" data-shot={shot}>
   <div className="kd-film">
     <header className="kd-film-head"><span key={shot}>{s.place}</span></header>
     <div className="kd-film-frame" role="img" aria-label={s.title}>
       <canvas ref={frame}/>
       <svg className="kd-film-actor" shapeRendering="crispEdges" preserveAspectRatio="none" aria-hidden="true">
         <g ref={actor}><PassageActor/></g>
       </svg>
       <canvas ref={overlay}/>
     </div>
     <div className="kd-film-progress" ref={line} aria-hidden="true"><i/></div>
     <div className="kd-film-lower">
       <div className="kd-film-caption" aria-live="polite">
         <p key={shot}>{s.caption}</p>
       </div>
       <div className="kd-actions">
         {shot!==last&&<button className="kd-film-skip" type="button" onClick={leave}>Пропустить</button>}
         <button className="kd-film-skip next" type="button" onClick={()=>{forward.current=true}}>
           {shot===last?(replay?'Вернуться':'На берег'):'Дальше'}<Icon name="play"/>
         </button>
       </div>
     </div>
   </div>
 </section>;
}
