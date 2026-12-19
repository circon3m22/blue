import type {KnopikRigDirection} from '../go/app/knopik-adventure-art';
import type {Gun} from './world';
import type {Payload} from './burst';

function LongArt({auto}:{auto:boolean}){
 return <g>
  <path fill="#19182a" d="M-39-15h23v-5h11v-3h26v4h36v-5h6v5h6v9H28v5H9v8H2v10h-13V-5h-10v4h-8v5h-12v-19z"/>
  <path fill="#894335" d="M-38-13h20v6h-5v4h-9v5h-6zM-6-4h7v4h-3v11h-7z"/>
  <path fill="#dd8442" d="M-38-13h20v3h-7v3h-6v3h-7zM-8 3h3v7h-3z"/>
  <path fill="#ffbf64" d="M-37-13h16v2h-16z"/>
  <path fill="#45495f" d="M-15-18h37v11h-37zM22-17h45v4H22z"/>
  <path fill="#9299a8" d="M-12-19h30v3h-30zM22-17h41v2H22z"/>
  <path fill="#d2e0d9" d="M-8-19H7v2H-8zM46-17h10v2H46z"/>
  {auto?<><path fill="#19182a" d="M10-7h14v8h4v6h6v5H19V9h-5V3h-4zM34-21h13v6H34z"/>
    <path fill="#49445a" d="M13-5h8v8h4v4h4v3h-8V7h-4V1h-4z"/>
    <path fill="#858398" d="M14-4h2v4h-2zM18 1h2v5h-2zM22 6h2v3h-2z"/>
    <path fill="#ac4a23" d="M21-18h21v11H21z"/>
    <path fill="#f29738" d="M21-17h21v4H21zM23-10h16v2H23z"/>
    <path fill="#282236" d="M24-16h4v3h-4zm7 0h4v3h-4zm7 0h3v3h-3zM-9-15H7v3H-9z"/>
    <path fill="#ffdb80" d="M4-15h4v3H4z"/>
  </>:<>
    <path fill="#20192c" d="M14-14h48v7H14z"/>
    <path fill="#85757b" d="M15-13h44v2H15z"/>
    <path fill="#d43432" d="M-10-14h18v6h-18z"/>
    <path fill="#ffd57a" d="M-9-14h3v5h-3zm6 0h3v5h-3zm6 0h3v5H3z"/>
    <g className="slide"><path fill="#261b2b" d="M17-15h30v12H17z"/>
    <path fill="#984529" d="M19-14h26v8H19z"/><path fill="#fdb656" d="M19-14h26v3H19z"/>
    <path fill="#552939" d="M22-11h2v5h-2zm5 0h2v5h-2zm5 0h2v5h-2zm5 0h2v5h-2z"/></g>
  </>}
 </g>
}
function SingleShot(){
 return <g>
  <path fill="#22192b" d="M-12-23h6v5h21v16H7v10H4v7h-16V7h3V-5h-3z"/>
  <path fill="#89452c" d="M-9-15h20v10H4V6H1v6h-10V8h3V-8h-3z"/>
  <path fill="#de8650" d="M-8-13H9v4H-4v9h-2v-9h-2z"/>
  <path fill="#ffc365" d="M-10-19h3v7h-3zM-10 10H3v3h-13zM7-5h3v6h7v-6h3v9H7z"/>
  <g className="breech">
    <path fill="#251e30" d="M1-19h35v-4h5v4h5v13H1z"/>
    <path fill="#575568" d="M4-17h39v9H4z"/><path fill="#ded7bc" d="M4-17h39v3H4z"/>
    <path fill="#c5863d" d="M4-18h12v10H4zM36-18h5v10h-5z"/>
    <path fill="#ffe696" d="M4-17h12v4H4zM36-17h5v4h-5z"/>
    <g data-muzzle="" transform="translate(46 -12)"/>
  </g>
 </g>
}
export function Equipped({view,pistol}:{view:KnopikRigDirection;pistol:React.ReactNode}){
 const axial=view==='front'||view==='back';
 return <>
 <g data-item="old" transform={axial?(view==='front'?'translate(-6 -10) rotate(90) scale(.5 .7)':'translate(7 -5) rotate(-90) scale(.7)'):
    view==='front-diagonal'?'rotate(28) scale(.85)':view==='back-diagonal'?'rotate(-27) scale(.82)':'scale(.92)'}>
   <SingleShot/>
 </g>
 <g data-item="glock">{pistol}
   <g data-muzzle="" transform={view==='front'?'translate(0 1)':view==='back'?'translate(0 -34)':
     view==='side'?'translate(38 -12)':view==='front-diagonal'?'translate(31 4)':'translate(27 -27)'}/>
 </g>
 {(['ak','scatter'] as const).map(id=><g key={id} data-item={id}>
 {axial?<g transform={view==='back'?'translate(0 -14) scale(1 -1)':'translate(0 -7)'}>
   <g data-muzzle="" transform={id==='ak'?'translate(0 23)':'translate(0 29)'}/>
   <path fill="#18182c"  d="M-11-25H9V7H6v17H-6V7h-5z"/>
   <path fill="#4a4353" d="M-8-23H6V4H-8zM-4 5h8v17h-8z"/>
   <path fill={id==='ak'?'#d37539':'#b23938'} d="M-8-6H6V9H-8z"/>
   <path fill="#a6b0bd" d="M-3-19h5v35h-5zM-6 15H6v8H-6z"/>
   <path fill="#1a192f" d="M-4 17h8v6h-8z"/>
   {id==='scatter'&&<path fill="#27273a" d="M-6 24H6v5H-6z"/>}
 </g>:<g transform={view==='side'?'scale(.93)':view==='front-diagonal'?'rotate(28) scale(.8 .9)':'rotate(-28) scale(.8 .9)'}>
   <g data-muzzle="" transform="translate(69 -15)"/>
   <LongArt auto={id==='ak'}/>
   <g className={id==='scatter'?'slide':''}>
   <path fill="#532f2a" d="M19-10h5v-4h12v4h3V1h-4v3H22V1h-3z"/>
   <path fill="#d78a4c" d="M21-9h15v9H21z"/>
   <path fill="#ffdc97" d="M22-10h4v6h-4zm6-2h3v7h-3zm5 2h3v5h-3z"/></g>
 </g>}
 </g>)}
 </>
}
type Slot=Gun|'paw';
const labels:Record<Slot|Payload,string>={old:'Старый',glock:'Glock',ak:'Калашников',scatter:'Дробовик',paw:'Лапа',lemon:'Лимонка',fire:'Молотов',smoke:'Дымовая'};
export const slots:Slot[]=['glock','ak','scatter','paw'];
export const allSlots:Slot[]=['glock','old','ak','scatter','paw'],duelSlots:Slot[]=['old','paw'],emptySlots:Slot[]=['paw'];
export const payloads:Payload[]=['lemon','fire','smoke'];

export function Throwable({id}:{id:Payload}){
  return <svg viewBox="0 0 24 24" data-payload={id} shapeRendering="crispEdges" aria-hidden="true">
   {id==='lemon'?<>
    <path d="M9 1h7v3h3v2h-4v3h3v3h2v8h-3v2H6v-2H4v-9h2V8h4V6H7V3h2z" fill="#121929"/>
    <path d="M10 3h6v2h-3v4h-3z" fill="#c8d3d5"/>
    <path d="M8 9h7v2h3v8h-3v2H8v-2H6v-8h2z" fill="#8d9f4d"/>
    <path d="M8 10h5v2h-3v7H7v-7h1z" fill="#c9db63"/>
    <path d="M5 13h14v3H5z" fill="#ffd753"/>
   </>:id==='fire'?<>
    <path d="M10 5h6v6h3v10h-2v2H8v-2H6V11h4z" fill="#161c2e"/>
    <path d="M11 6h4v6h2v9H8v-9h3z" fill="#c44829"/>
    <path d="M9 13h7v5H9z" fill="#ffc863"/><path d="M10 2h3v2h-3v3H6V5h2V1h2z" fill="#ff8335"/>
    <path d="M11 7h2v5h-2zM9 13h2v5H9zM8 4h2v2H8z" fill="#fff3bc"/>
   </>:<>
    <path d="M8 2h8v3h3v3h-2v1h2v13H5V9h3z" fill="#151a2e"/>
    <path d="M10 4h4v4h-4zM7 10h10v10H7z" fill="#8397b3"/>
    <path d="M8 10h3v10H8z" fill="#cfe2e7"/><path d="M7 13h10v4H7z" fill="#f3f5e6"/>
    <path d="M3 9H1V6h2V3h3v4H5v2zM4 1h2v1H4z" fill="#fff"/>
   </>}
  </svg>
}

function ItemIcon({id}:{id:Slot}){
 return <svg data-slot={id} viewBox="-48 -37 125 64" aria-hidden="true" shapeRendering="crispEdges">
       {id==='paw'?<g transform="translate(-13 -34) scale(4.5)">
         <path fill="#19182a" d="M1 3h2V1h2V0h5v2h2v1h1v5h-2v3H9v1H4v-1H2V8H0V4h1z"/>
         <path fill="#ffa860" d="M1 4h2v3H1zM4 2h2v3H4zM7 1h2v4H7zM10 4h2v3h-2zM5 6h3v1h1v1h1v2H3V8h1V7h1z"/>
         <path fill="#ffe5ae" d="M4 2h2v1H4zM7 1h2v1H7zM5 6h3v1H5zM4 7h3v1H4z"/>
       </g>:id==='old'?<g transform="translate(-8 3) scale(1.5)"><SingleShot/></g>:id==='glock'?<g transform="translate(-6 2) scale(1.44)">
        <path fill="#18182c" d="M-11-20h51v15H23v9H9v11H-7v-7h2V-5h-6z"/>
        <path fill="#575970" d="M-9-18h47v9H-9zM-2-6H8L5 12H-4z"/>
        <path fill="#a5b1c8" d="M-9-18h47v4H-9z"/>
        <path fill="#212437" d="M-6-16h2v6h-2zm4 0h2v6h-2zm4 0h2v6H2z"/>
        <path fill="#ffcd5c" d="M27-18h5v3h-5z"/></g>:<LongArt auto={id==='ak'}/>}
     </svg>;
}
export function GearButton(){
 return <button id="gear-open" aria-label="Выбор оружия" aria-controls="gear" aria-expanded="false">
  {allSlots.map(id=><ItemIcon key={id} id={id}/>)}
 </button>
}
export function GearPicker(){
 return <div id="gear" role="group" aria-label="Выбор оружия" aria-hidden="true">
   <div className="gear-tray">
    {allSlots.map(id=><button key={id} data-group="gear" data-choice={id} type="button" aria-pressed="false" tabIndex={-1}>
     <ItemIcon id={id}/>{labels[id]}
    </button>)}
    {payloads.map(id=><button key={id} data-group="toss" data-choice={id} type="button" aria-pressed="false" tabIndex={-1}>
     <Throwable id={id}/>{labels[id]}
    </button>)}
   </div>
   <div className="gear-hub" aria-hidden="true">×</div>
   <div className="gear-caption"><span>Колесо мыши</span>Выбор <kbd>Esc</kbd> Отмена</div>
 </div>
}
