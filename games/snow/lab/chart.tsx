import {useLayoutEffect,useRef,useState} from 'react';
import {drawChart,stops,unit,ox,oy} from './cartography';
import {clamp,type XY} from './math';
import {north,limit} from './coast';
import {road} from './rescue';
import {clouds} from './exploration';
import {forestRoute,gift,camp} from './patrol';
import {Icon} from './pixel-ui';
import type {World} from './world';

type View={x:number;y:number;scale:number};
const center={x:0,y:-1560};
const measure=()=>Math.min(innerWidth/4700,innerHeight/4020);
export function Chart({world,close}:{world:World;close:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null);
 const [sky]=useState(()=>world.exploration?clouds().toDataURL():null);
 const origin=()=>pin({x:-ox*unit,y:-oy*unit});
 const [view,setView]=useState<View>(()=>{
   if(world.rescue?.stage==='run'&&Math.abs(world.x-700)<990&&Math.abs(world.y+400)<690){
     return {x:700,y:-400,scale:Math.min(innerWidth/2220,innerHeight/1520)};
   }
   if(world.watch?.active&&!world.room){
     const path=[world,...world.watch.path,world.watch.mapPoint];
     const xs=path.map(p=>p.x),ys=path.map(p=>p.y);
     const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
     return {x:(x0+x1)/2,y:(y0+y1)/2,scale:clamp(Math.min(innerWidth/(x1-x0+550),innerHeight/(y1-y0+790)),measure(),measure()*5)};
   }
   if(world.patrol?.stage!=='road')return {...center,scale:measure()};
   const x=(gift.x+camp.x)/2+60,y=(gift.y+camp.y)/2;
   const scale=Math.min(innerWidth/1860,innerHeight/1370);
   if(Math.abs(world.x-x)>825||Math.abs(world.y-y)>570)return {...center,scale:measure()};
   return {x,y,scale};
 });
 const [goal,choose]=useState(world.destination);
 const here=world.room?.home??world;
 const visible=stops.filter(s=>!world.exploration||world.exploration.seen(s));
 const pin=(p:XY)=>({left:innerWidth/2+(p.x-view.x)*view.scale,top:innerHeight/2+(p.y-view.y)*view.scale});
 const project=(x:number,y:number)=>({x:view.x+(x-innerWidth/2)/view.scale,y:view.y+(y-innerHeight/2)/view.scale});
 const move=(x:number,y:number,scale:number)=>setView({x:clamp(x,-limit,limit),y:clamp(y,north,480),scale});
 const zoom=(by:number,x=innerWidth/2,y=innerHeight/2)=>{
   const p=project(x,y),s=clamp(view.scale*by,measure(),measure()*5);
   if(s===measure()){setView({...center,scale:s});return}
   move(p.x-(x-innerWidth/2)/s,p.y-(y-innerHeight/2)/s,s);
 };
 const select=(point?:XY&{name:string})=>{world.destination=point;choose(point)};
 const fingers=useRef(new Map<number,XY>()),start=useRef<XY|undefined>(undefined);
 const pinching=useRef<{distance:number;scale:number;focus:XY}|undefined>(undefined);
 const metrics=()=>{
   const [a,b]=[...fingers.current.values()];
   return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 };
 useLayoutEffect(()=>{
   const c=ref.current!.getContext('2d')!;
   drawChart(c);
   world.exploration?.paint(c);
   const run=world.rescue?.stage==='run';
   const route=world.watch?.path;
   if(route?.length||world.patrol?.stage==='road'||run){
     const start=route?.length?route[0]:run?{x:13,y:-52}:gift;
     c.beginPath();c.moveTo(ox+start.x/unit,oy+start.y/unit);
     for(const p of route?.length?route:run?road:forestRoute)c.lineTo(ox+p.x/unit,oy+p.y/unit);
     c.setLineDash([6,4]);c.lineWidth=5;c.strokeStyle='#fff4c4';c.stroke();
     c.lineWidth=3;c.strokeStyle='#bd3c29';c.stroke();c.setLineDash([]);
   }
   const reset=()=>setView({...center,scale:measure()});
   window.addEventListener('resize',reset);
   return()=>window.removeEventListener('resize',reset);
 },[]);
 const car=world.buggy,near=car&&Math.hypot(car.x-here.x,car.y-here.y)*view.scale<32;
 return <section className="chart" aria-label="Карта острова"
    onWheel={e=>zoom(Math.exp(-e.deltaY*.0018),e.clientX,e.clientY)}
    onPointerDown={e=>{
      const button=(e.target as HTMLElement).closest('button');
      if(button&&!button.matches('.map-label,.map-car'))return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const p={x:e.clientX,y:e.clientY};fingers.current.set(e.pointerId,p);
      start.current=fingers.current.size===1?p:undefined;
      if(fingers.current.size===2){
        const {x,y,distance}=metrics();
        pinching.current={distance,scale:view.scale,focus:project(x,y)};
      }
    }}
    onPointerMove={e=>{
      const all=fingers.current,old=all.get(e.pointerId);if(!old)return;
      const x=e.clientX,y=e.clientY;
      if(start.current&&Math.hypot(x-start.current.x,y-start.current.y)>5)start.current=undefined;
      all.set(e.pointerId,{x,y});
      const pinch=pinching.current;
      if(pinch&&all.size===2){
        const mid=metrics(),scale=clamp(pinch.scale*mid.distance/pinch.distance,measure(),measure()*5);
        move(pinch.focus.x-(mid.x-innerWidth/2)/scale,pinch.focus.y-(mid.y-innerHeight/2)/scale,scale);
      }else if(!start.current)move(view.x+(old.x-x)/view.scale,view.y+(old.y-y)/view.scale,view.scale);
    }}
    onPointerUp={e=>{
      if(!fingers.current.delete(e.pointerId))return;
      pinching.current=undefined;
      if(!start.current)return;
      const label=document.elementFromPoint(e.clientX,e.clientY)?.closest('button');
      if(label?.matches('.map-label,.map-car')){label.click();start.current=undefined;return}
      const point=project(e.clientX,e.clientY);
      const site=visible.find(s=>Math.hypot(s.x-point.x,s.y-point.y)<190);
      const quest=world.patrol;
      if(world.watch?.active&&Math.hypot(point.x-world.watch.mapPoint.x,point.y-world.watch.mapPoint.y)<190)select({...world.watch.mapPoint,name:'Цель задания'});
      else if(quest?.stage==='road'&&Math.hypot(point.x-quest.mapPoint.x,point.y-quest.mapPoint.y)<210)select({...quest.mapPoint,name:'Поселение'});
      else if(site)select(site);
      else if(Math.abs(point.x)<limit&&point.y>=north&&point.y<=480)select({...point,name:'Метка'});
      start.current=undefined;
    }}
    onPointerCancel={()=>{fingers.current.clear();start.current=undefined;pinching.current=undefined}}>
     {sky&&<div className="map-sky" style={{backgroundImage:'url('+sky+')',backgroundSize:1000*unit*view.scale+'px '+836*unit*view.scale+'px',backgroundPosition:origin().left+'px '+origin().top+'px'}}/>}
    <canvas ref={ref} width={1000} height={836} style={{...origin(),width:1000*unit*view.scale}}/>
    {visible.map(s=><button key={s.name} className="map-label" aria-pressed={goal?.name===s.name} style={{...pin(s),
      translate:(s.dx*Math.min(1,view.scale*7))+'px '+(s.dy*Math.min(1,view.scale*7))+'px'}} onClick={()=>select(s)}>{s.name}</button>)}
    {car&&!car.driving&&<button className="map-car" aria-label="Найти багги" style={{...pin(car),marginLeft:near?30:0}} onClick={()=>select({x:car.x,y:car.y,name:'Багги'})}>▰</button>}
    {(world.watch??world.patrol??world.rescue)?.active&&<i className="sos-map" style={pin((world.watch??world.patrol??world.rescue)!.mapPoint)}>!</i>}
    <i className="map-here" style={pin(here)}/>
    {goal&&<i className="flag" style={pin(goal)}/>}
    <header><small>ОСТРОВ</small>Корда</header>
    <div className="map-key"><span>Тропы</span><span>Высоты</span><span>Мелководье</span></div>
    <div className="rose" aria-label="Север">С<i/></div>
    <button className="tool map-close" autoFocus aria-label="Закрыть карту" onClick={close}><Icon name="close"/></button>
    <nav>
      <button className="tool" aria-label="Увеличить" onClick={()=>zoom(1.5)}>+</button>
      <button className="tool" aria-label="Уменьшить" onClick={()=>zoom(1/1.5)}>−</button>
      <button className="tool" aria-label="Показать Кнопика" onClick={()=>move(here.x,here.y,Math.max(measure()*2,view.scale))}><Icon name="goal"/></button>
      <button className="tool" aria-label="Весь остров" onClick={()=>setView({...center,scale:measure()})}><Icon name="map"/></button>
    </nav>
    <footer>{goal?<><button className="primary" onClick={close}>К цели · {goal.name}</button><button aria-label="Убрать метку" onClick={()=>select()}><Icon name="reset"/></button></>:<>
     <span><i className="map-here"/> Кнопик</span><span><b>▰</b> Багги</span>
     <small>{world.watch?.active?'Восклицательный знак — цель задания':world.rescue?.stage==='run'?'Красный пунктир ведёт к пирсу':world.patrol?.stage==='road'?'Красный пунктир ведёт к поселению':'Нажми на карту, чтобы поставить метку'}</small></>}</footer>
 </section>;
}
