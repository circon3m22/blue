import {useEffect,useState} from 'react';
// Two match-cut shots: the same ochre paws in a bus window and on a ferry rail.
export function Passage({land}:{land:()=>void}){
 const [shot,setShot]=useState(0);
 useEffect(()=>{const t=setTimeout(()=>shot===0?setShot(1):land(),shot===0?4200:6700);return()=>clearTimeout(t);},[shot,land]);
 useEffect(()=>{const event=(e:KeyboardEvent)=>{if(e.repeat)return;if(['KeyE','Space','Escape','Enter'].includes(e.code)){e.preventDefault();land();}};window.addEventListener('keydown',event);return()=>window.removeEventListener('keydown',event);},[land]);
 return <section className={'kd-passage '+(shot?'at-sea':'')} aria-label="Дорога к Корде">
  <svg key={shot} viewBox="0 0 840 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label={shot?'Тёплый борт парома, остров и башня на горизонте':'Заснеженный перевал за стеклом автобуса, кружка в лапах Кнопика'}>
   <defs><linearGradient id="pass-sky" x2="0" y2="1"><stop stopColor={shot?'#eeae81':'#7b9ba8'}/><stop offset="1" stopColor={shot?'#ffe6b5':'#e2d9be'}/></linearGradient></defs>
   <rect width="840" height="420" fill="url(#pass-sky)"/><circle cx={shot?670:180} cy="115" r="37" fill="#ffe4a8"/>
   <g className="kd-distant"><path d="M-50 214L84 150 140 172 205 126 237 128 275 97 340 142 395 136 470 181 540 170 588 137 671 164 730 142 865 188V260H-50Z" fill={shot?'#5c7970':'#6d8d9c'}/>
   {shot?<><path d="M580 208l32-22 52-9 37-45 26-8 12-11 38 26 30 3 26 26 47 14v32z" fill="#355552"/><path d="M714 139l2-30h7l3 30zm0-30v-6h10v6zm-2-6 7-5 7 5z" fill="#453e40"/></>:<path d="M100 156l40 16 65-46 32 2 38-31 65 45-56-15-16-15-25 34-32-3-71 40z" fill="#dbe5e1"/>}</g>
   {shot?<><path d="M0 204q180-13 375 0t465-4v220H0z" fill="#427e82"/><path d="M0 231l132-8 92 9 121-4 124 8 82-6 132 6 157-12v13l-163 8-134-3-95 4-124-4-112 1-84-5-128 8z" fill="#83b5a8"/>
   <path d="M0 313l840-40v15L0 335z" fill="#693e33"/><path d="M0 309l840-40v6L0 318z" fill="#ecaa72"/><path d="M124 321l10-1v100h-10zm491-23 10-1v123h-10z" fill="#3c4846"/></>:
   <><path d="M0 227q122-58 311-7t529-26v95H0z" fill="#e1e6de"/>{[80,112,175,225,373,408,603,629,680,790].map((x,i)=><path key={x} transform={'translate('+x+' 225) scale('+(i%3*.15+.67)+')'} d="m0-90-22 47h8l-18 25h10l-18 24h80L22-18h10L13-43h10z" fill="#486069"/>)}<path d="M0 25h840v15H0zm0 255h840v23H0zm75-226h13v212H75zm622 0h13v212h-13z" fill="#3c4f58"/><path d="M0 303h840v117H0z" fill="#5c4d48"/><path d="M0 303h840v12H0z" fill="#9c7d67"/><path d="M341 283h86v58h-11v8h-64v-8h-11z" fill="#cf7e4f"/><path d="M427 288h20v7h7v21h-7v8h-20v-8h13v-20h-13z" fill="#b66843"/><ellipse cx="384" cy="283" rx="43" ry="6" fill="#56352c"/><path className="kd-steam" d="M374 271q-11-15 0-30t0-19m19 48q13-14 3-27t1-22" fill="none" stroke="#fff1d2" strokeWidth="4" opacity=".65"/></>}
   <g fill="#b77443" stroke="#71432e" strokeWidth="4"><path d="m276 373 47-49 14-9 13-1 7 6 8-3 7 6-1 11-27 21-45 37z"/><path d="m485 374-44-44-12-9-13-3-9 5-7-2-7 6 4 11 22 17 42 39z"/></g>
  </svg><div className="kd-caption" key={'c'+shot}><small>{shot?'НЕСКОЛЬКО НЕДЕЛЬ СПУСТЯ':'СЕВЕРНЫЙ ПЕРЕВАЛ · ДОРОГА'}</small><h2>{shot?'На борту «Четверга»':'Последний автобус с перевала'}</h2><p>{shot?'Ада: «Я вижу старый маяк. Я больше не вижу прохода». Шлюпка уже у борта.':'Стекло дрожит. Кнопик греет лапы о кружку, пока последний снег исчезает за поворотом.'}</p></div><button autoFocus onClick={land}>{shot?'Сойти на берег →':'Пропустить дорогу →'}</button>
 </section>;
}
