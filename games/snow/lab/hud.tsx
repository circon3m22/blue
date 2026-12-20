import {useState,type ReactNode} from 'react';
import {GearButton,GearPicker,payloads,Throwable} from './gear';
import {StickFace} from '../go/app/game-movement-stick';
import {Icon,Vitality} from './pixel-ui';

import {StagePicker,mainMenu} from './stages';
function Skyline({winter}:{winter:boolean}){
 return <svg className="skyline" aria-hidden="true" viewBox="0 0 200 34" preserveAspectRatio="none" shapeRendering="crispEdges">
   <path fill={winter?'#486388':'#a35c77'} d="M0 0h200v34H0z"/>
   <path fill={winter?'#749dc1':'#ec8561'} d="M0 9h43V7h18v3h52V8h22v3h65v23H0z"/>
   <path fill={winter?'#e7af98':'#ffb362'} d="M0 20h61v-2h49v2h39v-3h51v17H0z"/>
   <path fill="#fff0b0" d="M161 6h6v1h2v2h1v2h1v5h-1v2h-1v2h-2v1h-6v-1h-2v-2h-1v-2h-1v-5h1V9h1V7h2zM69 4h1v1h-1zM14 4h2v1h-2zM140 5h1v1h-1zM124 8h1v1h-1z"/>
   <path fill="#f3d9bd" d="M9 10h12V9h6v2h4v1H9zM152 16h16v1h-16zM165 14h18v1h-18zM41 15h13v1H41z"/>
   {winter?<>{[[21,3],[53,12],[113,16],[142,8],[182,11]].map(([x,y])=><g key={x} transform={'translate('+x+' '+y+')'}>
    <path d="M0 28v-4h3v-4h5v-4h2v-3h3v-3h4V6h4V3h3V0h4v4h3v4h3v3h5v4h5v4h5v3h5v6z" fill="#435780"/>
    <path d="M3 24v-4h5v-4h2v-3h3v-3h4V6h4V3h3V0h3v5h-2v3h-3v6h-3v-2h-2v4h-3v5H9v3z" fill="#a5c4d5"/>
    <path d="M13 12v-2h4V6h4V3h3V0h4v4h3v5h-2V7h-3v3h-3V8h-3v4h-3v-2h-2v2z" fill="#fff7db"/>
   </g>)}
   <path fill="#263859" d="M0 20h27v4h21v3h24v2h65v-4h34v-4h29v13H0z"/>
   {Array.from({length:34},(_,i)=><path key={i} fill="#18263e" transform={'translate('+i*6+' 34) scale(1 '+(.2+(((i*19+6)%13)/13)*Math.abs(i-17)/12)+')'} d="M-6 0v-3h2v-3h2v-1h-2v-2h2v-3h1v-4h2v4h1v3h2v2H2v1h2v3h2v3z"/>)}</>:
   <><path d="M0 21h200v13H0z" fill="#347088"/><path d="M0 25h200v2H0zM0 30h200v4H0z" fill="#295170"/>
    <path d="M150 22h25v1h-25zm5 2h13v2h-13zm-6 4h20v1h-20zm9 3h7v1h-7z" fill="#ffdb8d"/>
    <path d="M0 26h19v1h7v2h8v2h9v3H0zM169 34v-2h9v-2h13v-2h9v6z" fill="#17283c"/>
    {[0,1].map(side=><path key={side} fill="#15253a" transform={side?'translate(200 0) scale(-1 1)':''} d="M15 31v-9h2v-5h2v-4h-3v2h-4v3h-2v-5h3v-2h3V9h-5V8H6v-2h9v1h5V3h4v3h-1v3h6v1h3v2h-9v2h3v4h-2v-2h-3v4h-2v6h2v5z"/>)}</>}
 </svg>
}

const hints=[['WASD','Движение'],['Shift','Бег'],['Пробел','Прыжок'],['Q','Кувырок'],['F','Удар'],['E','Действие / багги / оружие'],['Колесо','Выбор оружия'],['ЛКМ','Огонь'],['R','Перезарядка'],['ПКМ','Прицел'],['G','Бросок'],['B','Предмет для броска']];
const credits=window.knopikCredits?URL.createObjectURL(new Blob([window.knopikCredits],{type:'text/plain;charset=utf-8'})):'./audio/credits.txt';
export function ControlsHelp({winter=true}:{winter?:boolean}){
 return <>
       <dl className="keyboard-list">{[...hints,['M','Карта Корды']].map(([key,label])=><div key={key}><dt>{label}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl>
       <p className="touch-copy">Левый стик задаёт направление. Сдвинь его до края для бега. Зажми выбор над прыжком, веди палец к значку и отпусти. Кнопка огня стреляет в сторону взгляда. После последнего патрона Кнопик перезарядит оружие сам. Чтобы перезарядить раньше, коснись счётчика патронов. С лапой эта кнопка наносит удар. Зажми гранату для смены предмета. Для броска сразу тяни и отпускай. В багги направляй стик туда, куда хочешь ехать. Чем дальше отклонение, тем выше скорость. Газ даёт полный разгон. Для заднего хода остановись и отклони стик назад. На клавиатуре используй WASD и пробел для торможения.</p>
       {winter&&<p>На лыжах поворачивай влево и вправо. Вверх — тормозить, вниз — пригнуться.</p>}
       <a href={credits} target="_blank" rel="noreferrer">Звуки и лицензии</a>
 </>
}

type PauseProps={winter?:boolean;onResume:()=>void;children?:ReactNode};
export function PausePanel({winter=false,onResume,children}:PauseProps){
 const [page,setPage]=useState<'main'|'keys'|'settings'>('main');
 const play=()=>{setPage('main');onResume()};
 return <section className="sheet pause-panel">
   <header className="vista"><Skyline winter={winter}/><h2>{page==='settings'?'Настройки':page==='keys'?'Управление':'Пауза'}</h2></header>
   {page==='main'?<>
     <button id="resume" className="primary" autoFocus onClick={play}><Icon name="play"/>Продолжить</button>
     {!winter&&<button onClick={()=>setPage('settings')}><Icon name="settings"/>Настройки</button>}
     <button onClick={()=>setPage('keys')}><Icon name="pad"/>Управление</button>
     {children}
     <button onClick={mainMenu}><Icon name="book"/>Главное меню</button>
   </>:<>
     {page==='settings'?<StagePicker/>:<ControlsHelp winter={winter}/>}
     <button className="primary" autoFocus onClick={()=>setPage('main')}>Назад</button>
   </>}
 </section>
}

export function HUD({winter=false,hp=3,ice}:{winter?:boolean;hp?:number;ice?:{swimming:boolean;ready:boolean}}={}){
 return <div id="hud" data-winter={winter}>
 {!winter&&<i id="bearing" hidden/>}
 <Vitality hp={hp}/>{!winter&&<output id="place" hidden/>}
 <button id="ammo" hidden aria-label="Перезарядить" title="Перезарядка · R"><span/><i/></button>
 {!winter&&<div id="tools">
   <button id="map" className="tool" aria-label="Карта Корды" title="Карта · M"><Icon name="map"/></button>
   <button id="mute" className="tool" title="Звук"><Icon name="sound"/><Icon name="mute"/></button>
   <button id="pause" className="tool" title="Пауза · Esc" aria-label="Пауза"><Icon name="pause"/></button>
 </div>}
 {!winter&&<button id="ride" hidden><kbd>E</kbd><span>Сесть в багги</span></button>}
 <GearPicker/>
 <div id="touch">
   <GearButton/>
   <button className="pad" id="move" aria-label="Движение"><StickFace/></button>
   {!winter&&<button id="brake">Тормоз</button>}
   <button id="fire" aria-label="Стрелять"><Icon name="fire"/><Icon name="melee"/></button>
   <button id="toss" aria-label="Бросок, удерживай для выбора">{payloads.map(id=><Throwable id={id} key={id}/>)}</button>
   <button id="roll" aria-label="Кувырок"><Icon name="roll"/></button>
   <button id="jump" aria-label={ice?.swimming?"Залезть на лёд":"Прыжок"} aria-disabled={ice&&!ice.ready} data-climb={ice?.swimming}><Icon name={ice?.swimming?'climb':'jump'}/></button>
 </div>
 </div>
}
