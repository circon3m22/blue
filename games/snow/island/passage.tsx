import {useEffect,useRef,useState} from 'react';
import {Icon} from '../lab/pixel-ui';
import {drawPassageWinter} from './passage-winter';
import {drawPassageSea} from './passage-sea';
import './passage.css';

const shots=[
 {time:3.4,place:'СЕВЕРНЫЙ ПЕРЕВАЛ',title:'Дальний берег',caption:'Лёд стихает за спиной. Впереди, над дорогой, зажигаются фары.'},
 {time:4.1,place:'ПОСЛЕДНИЙ АВТОБУС',title:'Пока снег не кончится',caption:'Стекло дрожит. Кнопик греет лапы о кружку и смотрит, как за окном редеют ели.'},
 {time:4.9,place:'НЕСКОЛЬКО НЕДЕЛЬ СПУСТЯ',title:'На борту «Четверга»',caption:'Ада: «Старый маяк вижу. А прохода за ним больше нет».'},
 {time:4.0,place:'КОРДА · БУХТА ПРИБЫТИЯ',title:'Шлюпка у причала',caption:'Прибой перебирает доски. У шлюпки висит расписание.'},
] as const;
const starts=shots.map((_,i)=>shots.slice(0,i).reduce((a,c)=>a+c.time,0));
const end=starts.at(-1)!+shots.at(-1)!.time;
const paint=(g:CanvasRenderingContext2D,i:number,t:number)=>{
 g.save();g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=false;
 if(i<2)drawPassageWinter(g,i,t);else drawPassageSea(g,i,t);
 g.restore();
};
export function Passage({land,soundEnabled=true,replay=false}:{land:()=>void;soundEnabled?:boolean;replay?:boolean}){
 const frame=useRef<HTMLCanvasElement>(null),line=useRef<HTMLDivElement>(null),done=useRef(false);
 const [shot,setShot]=useState(0);
 const leave=()=>{if(!done.current){done.current=true;land();}};
 useEffect(()=>{
  const g=frame.current?.getContext('2d');if(!g)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const audio=(id:string)=>{const a=new Audio((window as Window&{knopikAudio?:Record<string,string>}).knopikAudio?.[id]??'./audio/'+id+'.mp3');
   a.loop=true;a.preload='auto';a.volume=0;
   try{void a.play().catch(()=>{});}catch{/* Silent until the next in-game gesture. */}
   return a;
  };
  const wind=soundEnabled?audio('wind'):undefined,sea=soundEnabled?audio('waves'):undefined;
  let id=0,previous=0,time=0,index=0,lastPaint=-1e4;
  const draw=(now:number)=>{
   if(done.current)return;
   id=requestAnimationFrame(draw);
   if(document.hidden){previous=0;return;}
   if(previous)time+=Math.min(.10,(now-previous)/1000);
   previous=now;
   if(time>=end){leave();return;}
   while(index<shots.length-1&&time>=starts[index+1]){index++;setShot(index);lastPaint=-1e4;}
   if(line.current)line.current.style.setProperty('--film-time',String(time/end));
   const dt=time-starts[index];
   if(now-lastPaint>=42){
    if(wind&&sea){
     const x=Math.max(0,Math.min(1,(time-starts[2]+.55)/1.1)),quiet=Math.max(0,Math.min(1,time/.65,(end-time)/.8));
     wind.volume=(1-x)*quiet*(index===0?.14:.053);sea.volume=x*quiet*(index===3?.15:.19);
    }
    const staticFrame=Boolean(reduced&&lastPaint!==-1e4);
    if(!staticFrame)paint(g,index,reduced?1.4:dt);
    lastPaint=now;
   }
  };
  const vis=()=>{if(document.hidden){wind?.pause();sea?.pause();}else{
   if(wind)void wind.play().catch(()=>{});if(sea)void sea.play().catch(()=>{});
  }};
  const key=(e:KeyboardEvent)=>{if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&['KeyE','Space','Escape','Enter'].includes(e.code)){e.preventDefault();leave();}};
  document.addEventListener('visibilitychange',vis);window.addEventListener('keydown',key);
  paint(g,0,reduced?1.4:0);id=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(id);document.removeEventListener('visibilitychange',vis);window.removeEventListener('keydown',key);
   for(const a of [wind,sea])if(a){a.pause();a.removeAttribute('src');a.load();}
  };
 },[land,soundEnabled]);
 const s=shots[shot];
 return <section className="kd-passage" aria-label="Дорога к Корде" data-shot={shot}>
   <div className="kd-film">
     <header className="kd-film-head"><span>KNOPIK SNOW</span><span>{'0'+(shot+1)} / 04</span></header>
     <div className="kd-film-frame"><canvas ref={frame} width={320} height={180} role="img" aria-label={s.title}/></div>
     <div className="kd-film-progress" ref={line} aria-hidden="true"><i/></div>
     <div className="kd-film-lower">
       <div className="kd-film-caption" aria-live="polite">
         <small>{s.place}</small><h2>{s.title}</h2><p>{s.caption}</p>
       </div>
       <button className="kd-film-skip" type="button" onClick={leave}><Icon name={shot===3?'play':'close'}/>{shot===3?(replay?'Вернуться к игре':'Сойти на берег'):(replay?'Закрыть фильм':'Пропустить дорогу')}</button>
     </div>
   </div>
 </section>;
}
