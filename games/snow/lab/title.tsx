import {useEffect,useRef,useState} from 'react';
import {PassageActor,passagePlayer} from '../island/passage-actor';
import {dawn} from '../island/passage-sea';
import {navigate,newJourney,savedRoute} from './stages';
import {Icon} from './pixel-ui';
import './title.css';

function Coast(){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   const root=host.current!,body=root.querySelector('svg>g') as SVGGElement;
   const player=passagePlayer(body);
   const [sea,front]=Array.from(root.querySelectorAll('canvas'),el=>el.getContext('2d')!);
   const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
   let frame=0,last=-100;
   const draw=(time:number)=>{
     if(!still)frame=requestAnimationFrame(draw);
     if(time-last<50)return;
     last=time;
     front.clearRect(0,0,front.canvas.width,front.canvas.height);
     dawn(sea,time*.00058+10,front,player,true);
   };
   const resize=()=>{
     const ratio=innerWidth/innerHeight,w=Math.max(224,Math.min(800,Math.round(300*ratio))),h=Math.round(w/ratio);
     for(const g of [sea,front]){g.canvas.width=w;g.canvas.height=h;g.imageSmoothingEnabled=false}
     body.ownerSVGElement!.setAttribute('viewBox','0 0 '+w+' '+h);
     if(still){last=-100;draw(0)}
   };
   resize();if(!still)frame=requestAnimationFrame(draw);
   window.addEventListener('resize',resize);
   return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize)};
 },[]);
 return <div className="title-coast" aria-hidden ref={host}><canvas/><svg className="kd-film-actor" shapeRendering="crispEdges"><g><PassageActor/></g></svg><canvas/></div>
}
export function Title({settings,hidden}:{settings:()=>void;hidden:boolean}){
 const route=savedRoute(),[confirm,ask]=useState(false);
 return <main className="title-screen">
   <Coast/>
   {!hidden&&<section aria-label="Главное меню" className="title-actions">
     <h1>KNOPIK<span>SNOW</span></h1>
     {confirm?<div className="sheet">
       <p>Начать с лесной тропы? Текущий прогресс всей игры будет удалён.</p>
       <button onClick={newJourney}>Начать заново</button>
       <button className="primary" autoFocus onClick={()=>ask(false)}>Назад</button>
     </div>:<nav>
       {route&&<button autoFocus className="primary" onClick={()=>navigate(route)}><Icon name="play"/>Продолжить</button>}
       <button className={route?'':'primary'} autoFocus={!route} onClick={()=>route?ask(true):newJourney()}><Icon name={route?'reset':'play'}/>Новая игра</button>
       <button onClick={settings}><Icon name="settings"/>Настройки</button>
     </nav>}
   </section>}
 </main>
}
