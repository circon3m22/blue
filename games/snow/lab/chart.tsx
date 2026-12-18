import {useLayoutEffect,useRef} from 'react';
import {seaDistance,trail,delta,height,beacon,pier} from './coast';
import {hash,noise,type XY} from './math';
import {Icon} from './pixel-ui';
import type {World} from './world';

const width=350,rows=282,unit=15;
const pin=({x,y}:XY)=>({left:((x/unit+175)/width*100)+'%',top:((y/unit+250)/rows*100)+'%'});
const sites=[
 {x:beacon.x,y:beacon.y-120,name:'Маяк'},
 {x:-635,y:-2130,name:'Скалы'},
 {x:-1560,y:-1280,name:'Мангры'},
 {x:376,y:-1440,name:'Джунгли'},
 {x:pier.x+120,y:pier.y-120,name:'Деревня'},
 {x:0,y:252,name:'Пляж'}
];
function paint(c:CanvasRenderingContext2D){
 for(let i=0;i<width;i++)for(let j=0;j<rows;j++){
   const x=(i-175)*unit,y=(j-250)*unit,d=seaDistance(x,y);
   const v=noise(i/5,j/5)+hash(i,j)*.31,wet=delta(x,y)>.4,h=height(x,y);
   const sea=d>198?'#166089':d>102?'#197f9c':d>48?'#26a9b5':d>17?'#59cfca':'#d6f9dd';
   const forest=v>.91?'#6caa56':v>.66?'#509b51':v>.49?'#338551':'#26745b';
   c.fillStyle=d>0?wet?'#459f96':sea:trail(x,y)<24?'#f7ce82':d>-90||y>-244&&Math.abs(x)<1050?'#ffe5a7':
     h>45?v>.6?'#ead598':'#c6af7f':h>16?'#91b457':wet?'#205951':forest;
   c.fillRect(i,j,1,1);
   if(d>260&&hash(i,j)>.994){c.fillStyle='#387c9b';c.fillRect(i-4,j,4,1)}
 }
}
export function Chart({world,close}:{world:World;close:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null);
 useLayoutEffect(()=>{paint(ref.current!.getContext('2d')!)},[]);
 return <section className="chart">
   <header>Остров Корда<button onClick={close} className="tool" aria-label="Закрыть карту"><Icon name="close"/></button></header>
   <div className="chart-land">
     <canvas ref={ref} width={width} height={rows}/>
     {sites.map(s=><span key={s.name} style={pin(s)}>{s.name}</span>)}
     {world.buggy&&!world.buggy.driving&&<i className="car-pin" style={{...pin(world.buggy),marginLeft:Math.hypot(world.buggy.x-world.x,world.buggy.y-world.y)<185?17:0}}/>}
     <i className="player-pin" style={pin(world)}/>
   </div>
   <footer><i className="player-pin"/>Кнопик {world.buggy&&!world.buggy.driving&&<><i className="car-pin"/>Багги</>}</footer>
 </section>;
}
