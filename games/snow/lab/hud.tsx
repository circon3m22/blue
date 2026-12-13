const paths={
 toss:'M9 4h6v4l4 4v7l-4 3H9l-4-3v-7l4-4z M6 13h12M6 17h12M12 9v12M14 4h4l3 5',
 sound:'M2 9h4l6-5v16l-6-5H2z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M2 9h4l6-5v16l-6-5H2z M16 9l6 6m0-6-6 6',
 reset:'M4 5v6h6 M4 11a8 8 0 1 1 1 6',
 pause:'M6 4h3v16H6z M15 4h3v16h-3z',
 jump:'M12 17V3M5 10l7-7 7 7M5 21h14',
 roll:'M21 13a9 9 0 1 1-3-7l3 3m0-7v7h-7 M15 14a3 3 0 1 1-3-4',
 fire:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.2',
 melee:'M3 10V6h4v5-8h4v8-9h4v9-7h4v10l-2 2-1 5H7l-4-7zm5 3h7v4',
};
function Icon({name}:{name:keyof typeof paths}){
 return <svg className={name} viewBox="0 0 24 24" fill={name==='pause'?'currentColor':'none'} stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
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
const hints=[['WASD','Ходьба'],['Shift','Бег'],['Пробел','Прыжок'],['Q','Кувырок'],['F','Удар'],['E','Пистолет'],['ЛКМ','Огонь'],['G','Бросок']];
const credits=window.knopikCredits?URL.createObjectURL(new Blob([window.knopikCredits],{type:'text/plain;charset=utf-8'})):'./audio/credits.txt';
export function HUD({winter=false}:{winter?:boolean}={}){
 return <div id="hud" data-winter={winter}>
 <div id="maps"><button id="beach" aria-pressed={!winter}><Island/>Пляж</button><button id="snow" aria-pressed={winter}><Island snow/>Снег</button></div>
 <div id="health" role="meter" aria-label="Здоровье" aria-valuemin={0} aria-valuemax={3} aria-valuenow={3}>
   {[1,2,3].map(n=><svg key={n} viewBox="0 0 15 13" shapeRendering="crispEdges">
    <path d="M2 0H6V2H9V0H13V2H15V6H13V8H11V10H9V12H6V10H4V8H2V6H0V2H2Z" fill="currentColor"/>
    <path d="M2 2H5V3H3V5H2Z" fill="#fff1cd"/>
   </svg>)}
 </div>
 <div id="tools">
   <button id="mute" title="Звук · M"><Icon name="sound"/><Icon name="mute"/></button>
   <button id="reset" title="Начать заново · R" aria-label="Начать заново"><Icon name="reset"/></button>
   <button id="pause" title="Пауза и управление · Esc" aria-label="Пауза и управление"><Icon name="pause"/></button>
 </div>
 <div id="hints">{hints.map(([key,label])=><span key={key}><kbd>{key}</kbd>{label}</span>)}</div>
 <div id="touch">
   <button className="pad" id="move" aria-label="Движение"><i/></button>
   <button className="pad" id="fire" aria-label="Направление огня"><i><Icon name="fire"/></i></button>
   <button id="toss" aria-label="Бросок"><Icon name="toss"/></button>
   <button id="melee" aria-label="Удар"><Icon name="melee"/></button>
   <button id="roll" aria-label="Кувырок"><Icon name="roll"/></button>
   <button id="jump" aria-label="Прыжок"><Icon name="jump"/></button>
 </div>
 <div id="help" hidden>
   <section role="dialog" aria-modal="true" aria-label="Пауза">
     <h1>Пауза</h1>
     <div className="desktop">
       {hints.map(([key,label])=><div key={key}>{label}<kbd>{key}</kbd></div>)}
       <div>Прицеливание<kbd>ПКМ</kbd></div>
       <div>Смена карты<kbd>1 / 2</kbd></div>
     </div>
     <p className="mobile">Левый стик управляет движением. Отклоняй его до края для бега. Чтобы стрелять на ходу, тяни правый прицел в нужную сторону. Потяни значок гранаты и отпусти для броска.</p>
     <p className="desktop">Удерживай G и наведи мышь на точку броска. Отпусти G, чтобы бросить.</p>
     <p>Кнопик плывёт сам, когда становится глубоко. На берегу попробуй ударить шезлонг или пнуть мяч. Краб поднимает клешни перед рывком. Увернись кувырком или перепрыгни его.</p>
     <button id="resume">Продолжить</button>
     <a href={credits} target="_blank" rel="noreferrer">Записи и лицензии</a>
   </section>
 </div>
 </div>
}
