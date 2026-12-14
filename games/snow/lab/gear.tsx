import type {KnopikRigDirection} from '../go/app/knopik-adventure-art';
import type {Gun} from './world';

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
export function Equipped({view,pistol}:{view:KnopikRigDirection;pistol:React.ReactNode}){
 const axial=view==='front'||view==='back';
 return <>
 <g data-item="glock">{pistol}</g>
 {(['ak','scatter'] as const).map(id=><g key={id} data-item={id}>
 {axial?<g transform={view==='back'?'translate(0 -14) scale(1 -1)':'translate(0 -7)'}>
   <path fill="#18182c" d="M-11-25H9V7H6v17H-6V7h-5z"/>
   <path fill="#4a4353" d="M-8-23H6V4H-8zM-4 5h8v17h-8z"/>
   <path fill={id==='ak'?'#d37539':'#b23938'} d="M-8-6H6V9H-8z"/>
   <path fill="#a6b0bd" d="M-3-19h5v35h-5zM-6 15H6v8H-6z"/>
   <path fill="#1a192f" d="M-4 17h8v6h-8z"/>
   {id==='scatter'&&<path fill="#27273a" d="M-6 24H6v5H-6z"/>}
 </g>:<g transform={view==='side'?'scale(.93)':view==='front-diagonal'?'rotate(28) scale(.8 .9)':'rotate(-28) scale(.8 .9)'}>
   <LongArt auto={id==='ak'}/>
   <g className={id==='scatter'?'slide':''}>
   <path fill="#532f2a" d="M19-10h5v-4h12v4h3V1h-4v3H22V1h-3z"/>
   <path fill="#d78a4c" d="M21-9h15v9H21z"/>
   <path fill="#ffdc97" d="M22-10h4v6h-4zm6-2h3v7h-3zm5 2h3v5h-3z"/></g>
 </g>}
 </g>)}
 </>
}
const labels:Record<Gun,string>={glock:'Glock',ak:'Калашников',scatter:'Дробовик'};
export const slots=Object.keys(labels) as Gun[];
export function GearPicker(){
 return <div id="gear" role="group" aria-label="Выбор оружия" aria-hidden="true">
   <div className="gear-tray">
    {slots.map(id=><button key={id} data-choice={id} type="button" aria-pressed="false" tabIndex={-1}>
     <svg viewBox="-48 -37 125 64" aria-hidden="true" shapeRendering="crispEdges">
       {id==='glock'?<g transform="translate(-6 2) scale(1.44)">
        <path fill="#18182c" d="M-11-20h51v15H23v9H9v11H-7v-7h2V-5h-6z"/>
        <path fill="#575970" d="M-9-18h47v9H-9zM-2-6H8L5 12H-4z"/>
        <path fill="#a5b1c8" d="M-9-18h47v4H-9z"/>
        <path fill="#212437" d="M-6-16h2v6h-2zm4 0h2v6h-2zm4 0h2v6H2z"/>
        <path fill="#ffcd5c" d="M27-18h5v3h-5z"/></g>:<LongArt auto={id==='ak'}/>}
     </svg>
     {labels[id]}
    </button>)}
   </div>
   <div className="gear-caption"><span>Колесо мыши</span>Выбор <kbd>Esc</kbd> Отмена</div>
 </div>
}
