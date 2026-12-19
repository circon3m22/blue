import {useState,type ReactNode} from 'react';
import {GearButton,GearPicker,payloads,Throwable} from './gear';
import {StickFace} from '../go/app/game-movement-stick';
import {Icon,Vitality} from './pixel-ui';

function Island({snow=false}){
  return <svg className="island" viewBox="0 0 26 24" shapeRendering="crispEdges" aria-hidden="true">
    {snow?<><path fill="#557cac" d="M1 21v-4h3v-4h3V9h3V5h2V2h3v4h2v4h3v4h2v3h3v4z"/>
      <path fill="#8bd3f4" d="M1 21v-3h4v-5h3v-3h3V7h3v6h-2v4H9v4z"/>
      <path fill="#fffdf3" d="M6 14v-3h2V8h2V5h2V2h3v4h2v4h2v3h-4v-2h-2v3h-3v-2H8v2z"/>
      <path fill="#235555" d="M16 21v-3h2v-3h2v-3h1v3h2v3h2v3z"/><path fill="#e1fff9" d="M16 18h3v-3h3v2h-2v2h-4z"/></>:
      <><path fill="#ffb238" d="M16 3h6v2h2v5h-2v2h-6v-2h-2V5h2Z"/>
      <path fill="#278ba9" d="M0 19h26v3H0z"/><path fill="#65e4de" d="M0 18h9v3H0zm20 0h6v2h-6z"/>
      <path fill="#87412c" d="M8 7h3v4h2v4h2v4h-3v-3h-2v-5H8z"/>
      <path fill="#f69745" d="M4 19h3v-2h12v2h3v2H4z"/><path fill="#fff4b1" d="M6 19h3v-2h8v2h2v1H6z"/>
      <path fill="#126154" d="M1 11V8h2V6h3V4H4V2h5v3h2V2h5v2h-2v2h3v2h2v3h-3V9h-5V8H9v3H7v3H5v-4H3v1z"/>
      <path fill="#4aab46" d="M2 7h5V5H5V3h3v2h2v2h3V6h3v2H9v2H6V8H2z"/></>}
  </svg>
}

// Pixel panoramas use the same skyline at every screen size.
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

const hints=[['WASD','Движение'],['Shift','Бег'],['Пробел','Прыжок'],['Q','Кувырок'],['F','Удар'],['E','Действие / багги / оружие'],['Колесо','Выбор оружия'],['ЛКМ','Огонь'],['R','Перезарядка'],['ПКМ','Прицел'],['G','Бросок'],['B','Предмет для броска'],['1 / 2','Смена карты']];
const credits=window.knopikCredits?URL.createObjectURL(new Blob([window.knopikCredits],{type:'text/plain;charset=utf-8'})):'./audio/credits.txt';
type PauseProps={winter?:boolean;onResume:()=>void;onRestart?:()=>void;children?:ReactNode};
export function PausePanel({winter=false,onResume,onRestart,children}:PauseProps){
 const [page,setPage]=useState<'main'|'keys'|'restart'>('main');
 const play=()=>{setPage('main');onResume()};
 const choose=(snow:boolean)=>{if(snow===winter)play();else location.hash=snow?'snow':'island'};
 return <section className="sheet pause-panel">
   <header className="vista"><Skyline winter={winter}/><h2>{page==='keys'?'Управление':page==='restart'?'Сначала?':'Пауза'}</h2></header>
   {page==='main'?<>
     <button id="resume" className="primary" autoFocus onClick={play}><Icon name="play"/>Продолжить</button>
     <div id="maps" aria-label="Локации">
       <button id="snow" aria-pressed={winter} onClick={()=>choose(true)}><Island snow/>Снег</button>
       <button id="beach" aria-pressed={!winter} onClick={()=>choose(false)}><Island/>Корда</button>
     </div>
     <button onClick={()=>setPage('keys')}><Icon name="pad"/>Управление</button>
     {children}
     {onRestart&&<button className="plain" id="reset" onClick={()=>setPage('restart')}><Icon name="reset"/>Начать заново</button>}
   </>:<>
     {page==='keys'?<>
       <dl className="keyboard-list">{(winter?hints:[...hints,['M','Карта Корды']]).map(([key,label])=><div key={key}><dt>{label}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl>
       <p className="touch-copy">Левый стик задаёт направление. Сдвинь его до края для бега. Зажми выбор над прыжком, веди палец к значку и отпусти. Кнопка огня стреляет в сторону взгляда. Коснись счётчика патронов для перезарядки. С лапой эта кнопка наносит удар. Зажми гранату для смены предмета. Для броска сразу тяни и отпускай. В багги направляй стик туда, куда хочешь ехать. Чем дальше отклонение, тем выше скорость. Газ даёт полный разгон. Для заднего хода остановись и отклони стик назад. На клавиатуре используй WASD и пробел для торможения.</p>
       {winter&&<p>На лыжах поворачивай влево и вправо. Вверх — тормозить, вниз — пригнуться.</p>}
       <a href={credits} target="_blank" rel="noreferrer">Звуки и лицензии</a>
     </>:<><p>{winter?'Начать путь с лесной тропы? Текущее сохранение будет заменено.':'Вернуться на берег и начать заново? Прогресс миссии на острове будет сброшен.'}</p><button onClick={()=>{setPage('main');onRestart?.()}}>Начать заново</button></>}
     <button className="primary" autoFocus onClick={()=>setPage('main')}>Назад</button>
   </>}
 </section>
}

export function HUD({winter=false,hp=3}:{winter?:boolean;hp?:number}={}){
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
   <button id="jump" aria-label="Прыжок"><Icon name="jump"/></button>
 </div>
 </div>
}
