import {Vector3} from 'three'
import {hud,icon} from './hud.js'
const $=s=>document.querySelector(s)
const hints={run:'Беги по следам через сугробы',jump:'Перепрыгни ручей',roll:'Кувырок под веткой',log:'Прыгай через бревно',ski:'Толкайся палками, чтобы набрать ход',crest:'Прыгни на гребне',ice:'Перейди реку по льду',tracks:'Ищи следы в снегу',tracksAgain:'Иди по следам к огням',bend:'За поворотом ущелье',door:'Войди в дверь приюта'}
const goals={approach:'Северный перевал',reveal:'Метель усиливается',drift:'Доберись до приюта',gorge:'Перейди ущелье',whiteout:'Найди приют в метели',shelter:'Войди в приют',arrival:'Горный приют'}
const saveKey='goat-snow-checkpoint'
export function winterControls(e,canvas,stages,island,audio,voyage){
 document.title='Кнопик • Северный перевал'
 hud()
 document.body.classList.add('winter')
 document.head.insertAdjacentHTML('beforeend',`<style>
 .winter canvas{cursor:grab}
 .winter #hud{width:fit-content;max-width:calc(100vw - 33px);font-size:clamp(16px,2.4vw,19px)}
 .winter #hud .panel{color:#fff7e2;background:#172139e6;padding:6px 12px}
 .winter #touch :is(#weapon,#fire,#toss){display:none}
 .winter #touch #up{position:relative;bottom:0}
 .winter #touch #fast{right:0;bottom:68px}
 .winter #touch #roll{margin-right:5px}
 .winter #keys{font-size:16px}
 .winter #keys .panel{background:#1f2942cb}
 .winter #menu :is(select,option){font:inherit;color:var(--cream);background:var(--slate);width:100%;padding:7px;min-width:0}
 .winter #menu section{grid-template-columns:100%}
 #message{position:fixed;z-index:3;max-width:min(90vw,540px);width:max-content;left:50%;bottom:calc(var(--bottom) + 60px);transform:translateX(-50%)}
 #message strong{display:block;color:var(--gold)}
 #message.talk{padding:16px;background:var(--night);color:var(--cream);text-align:left}
 #message small{color:var(--gold);display:block;text-align:right}
 #fadeWinter{position:fixed;inset:0;background:#11172e;pointer-events:none;z-index:3;opacity:0}
 .flying #message,.sailing :is(header,footer,#hud,#message,#touch,#hurt){display:none!important}
 .sailing #skip{position:fixed;top:max(8px,env(safe-area-inset-top));right:12px;z-index:4;font-size:15px;min-height:32px;padding:4px 8px;background:#131f37ad;color:#ffefc9}
 @media(pointer:coarse),(max-width:740px){#message{bottom:calc(var(--bottom) + 145px);font-size:18px}}
 @media(max-height:460px){#message{bottom:40%;max-width:65vw}}
 </style>`)
 $('#hud').innerHTML='<div class="panel"></div>'
 $('#help').innerHTML='<select aria-label="Этап пролога"><option value="">Выбрать этап</option></select>'
 const select=$('#help select')
 for(const [code,label] of stages)select.add(new Option(label,code))
 function load(code){location.hash=code;location.reload()}
 select.onchange=()=>{if(select.value)load(select.value)}
 $('#shore').textContent='Перейти на остров';$('#shore').onclick=island
 $('#home').textContent='С начала пролога';$('#home').onclick=()=>load('winter')
 const cp=$('#peace')
 let saved
 try{saved=localStorage.getItem(saveKey)}catch{}
 cp.hidden=!saved||!stages.some(([k])=>k===saved)
 cp.textContent='Сохранённый этап'
 cp.onclick=()=>load(saved)
 document.body.insertAdjacentHTML('beforeend','<button id="message" class="gold" hidden></button><div id="fadeWinter"></div>')
 const prompt=$('#message'),pad=$('#pad'),stick=$('#stick')
 const keys=new Set()
 let oldTask,oldHelp,oldPrompt,oldHP
 let x=0,y=0,run=false,drag=null,thumb=null,lastTap=0,last='',sailing=false
 const state={paused:false,mode:1,photo:false,fixed:true,yaw:0,pitch:.823,zoom:12,motion:new Vector3(),read,update}
 try{state.fixed=localStorage.getItem('winter-view')!=='orbit'}catch{}
 $('#view').classList.toggle('on',state.fixed)
 function clear(){
   x=y=0;run=false;keys.clear();e.clearInput()
   stick.style.transform='';thumb=drag=null
 }
 function pause(value){
   if(sailing)return
   clear();state.paused=value;audio.pause(value);$('#menu').hidden=!value
 }
 $('#pause').onclick=()=>pause(true);$('#resume').onclick=()=>pause(false)
 $('#audio').onclick=()=>$('#audio').innerHTML=icon(audio.mute()?'sound':'mute')
 $('#fx').onclick=()=>{state.mode=(state.mode+1)%3;style()}
 function style(){$('#fx').textContent='Графика · '+['Чёткая','Пиксель','Ретро'][state.mode]}
 style()
 function camera(){
   state.fixed=!state.fixed;state.yaw=0
   try{localStorage.setItem('winter-view',state.fixed?'top':'orbit')}catch{}
   $('#view').classList.toggle('on',state.fixed)
 }
 $('#view').onclick=camera
 function photo(){
   state.photo=!state.photo;clear()
   if(!state.photo&&state.fixed)state.yaw=0
   document.body.classList.toggle('flying',state.photo)
 }
 $('#cam').onclick=photo
 function action(){
   if(state.paused||sailing||state.photo)return
   if(e.talking){e.closeDialogue();return}
   if(location.hash==='#voyage'||(e.chapter==='crossed'&&e.view().interaction)){
     clear();sailing=true;document.body.classList.add('sailing')
     const skip=document.createElement('button')
     skip.id='skip';skip.textContent='Пропустить';skip.onclick=island;document.body.append(skip)
     voyage();return
   }
   if(e.interact())audio.play('tool',new Vector3(e.player.x/36,0,e.player.y/36),.24)
 }
 prompt.onclick=action
 function once(code){
   if(sailing)return
   if(code==='Escape'){if(state.photo)photo();else pause(!state.paused);return}
   if(state.paused)return
   if(code==='KeyF')photo()
   if(state.photo)return
   if(code==='KeyC')camera()
   if(code==='KeyE'||code==='Enter')action()
   if(code==='Space'){if(e.talking)action();else{e.takeControl();e.jump()}}
   if(code==='KeyQ'){e.takeControl();e.dodge()}
 }
 window.addEventListener('keydown',a=>{
   if(a.target===select&&state.paused)return
   if(a.code==='Space'||a.code.startsWith('Arrow'))a.preventDefault()
   keys.add(a.code);if(!a.repeat)once(a.code)
 })
 window.addEventListener('keyup',a=>keys.delete(a.code))
 window.addEventListener('blur',clear)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})
 for(const [id,code] of [['up','Space'],['roll','KeyQ'],['fast','ShiftLeft']]){
   const b=$('#'+id)
   b.onpointerdown=a=>{a.preventDefault();b.setPointerCapture(a.pointerId);if(id==='fast')run=true;else once(code)}
   b.onlostpointercapture=()=>{if(id==='fast')run=false}
 }
 function move(a){
   if(thumb!==a.pointerId)return
   const rect=pad.getBoundingClientRect()
   const u=a.clientX-rect.x-rect.width/2,v=a.clientY-rect.y-rect.height/2,len=Math.max(36,Math.hypot(u,v))
   x=u/len;y=v/len
   stick.style.transform='translate('+x*28+'px,'+y*28+'px)'
 }
 pad.onpointerdown=a=>{thumb=a.pointerId;pad.setPointerCapture(thumb);move(a)}
 pad.onpointermove=move
 pad.onlostpointercapture=()=>{x=y=0;thumb=null;stick.style.transform=''}
 canvas.onpointerdown=a=>{
   if(state.photo&&performance.now()-lastTap<320)photo()
   lastTap=performance.now();drag={id:a.pointerId,x:a.clientX,y:a.clientY}
   canvas.setPointerCapture(a.pointerId)
 }
 canvas.onpointermove=a=>{
   if(!drag||drag.id!==a.pointerId||state.fixed&&!state.photo||sailing)return
   state.yaw-=(a.clientX-drag.x)*.006
   state.pitch=Math.max(.24,Math.min(1.34,state.pitch+(a.clientY-drag.y)*.005))
   drag.x=a.clientX;drag.y=a.clientY
 }
 canvas.onlostpointercapture=()=>drag=null
 canvas.onwheel=a=>{state.zoom=Math.min(19,Math.max(5,state.zoom+a.deltaY*.008))}
 function read(dt){
   const key=(a,b)=>Number(keys.has(a)||keys.has(b))
   const u=x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),v=y+key('KeyS','ArrowDown')-key('KeyW','ArrowUp')
   if(state.photo){state.motion.set(u,key('KeyE','Space')-key('KeyQ'),v).multiplyScalar(dt*6);return}
   if(Math.hypot(u,v)>.09)e.takeControl()
   const a=e.inside?0:state.yaw
   e.setInput(u*Math.cos(a)+v*Math.sin(a),v*Math.cos(a)-u*Math.sin(a))
   if(run||key('ShiftLeft','ShiftRight'))e.beginAction('run');else e.endAction('run')
 }
 function update(){
   const v=e.view(),r=e.riverRun
   let code=v.stage==='free'?'chapter:'+v.chapter:'intro:'+v.stage
   if(code!==last&&!v.cinematic&&(v.stage!=='drift'||e.player.x>620)&&v.chapter!=='crossing'){
     last=saved=code;cp.hidden=false
     try{localStorage.setItem(saveKey,code)}catch{}
   }
   if(oldHP!==v.hp){oldHP=v.hp;document.querySelectorAll('.heart').forEach((el,i)=>el.classList.toggle('empty',i>=v.hp))}
   $('#hurt').style.opacity=r?.hurtFlash||0
   $('#fadeWinter').style.opacity=v.chapter==='sleeping'?Math.min(1,(e.time-e.storyAt)*.64):v.chapter==='waking'?Math.max(0,1-(e.time-e.storyAt)*1.48):0
   const task=v.working?v.workLabel+' · '+v.workProgress+'%':v.hint&&!v.interaction&&!v.swimming&&!r?hints[v.hint]:goals[v.stage]||v.task
   if(task!==oldTask){oldTask=task;$('#hud .panel').textContent=task||'Рассвет'}
   const help=v.onSkis?'WASD · Лыжи     Shift · Толчок     Пробел · Прыжок     E · Действие':r?'WASD · Движение     Shift · Бег     Пробел · Прыжок     E · Действие':'WASD · Ходьба     Shift · Бег     Пробел · Прыжок     Q · Кувырок     E · Действие'
   if(help!==oldHelp){oldHelp=help;$('#keys .panel').textContent=help}
   $('#roll').style.visibility=e.canRoll?'visible':'hidden'
   $('#roll').classList.toggle('cool',!v.dodgeReady)
   $('#fast').style.opacity=v.runReady?1:.54
   $('#up').style.opacity=v.jumpReady?1:.54
   if(oldPrompt===(v.dialogue||v.interaction))return
   oldPrompt=v.dialogue||v.interaction
   prompt.hidden=!v.dialogue&&!v.interaction
   if(!prompt.hidden){
     prompt.classList.toggle('talk',!!v.dialogue)
     if(v.dialogue)prompt.innerHTML='<strong>'+v.speaker+'</strong>'+v.dialogue+'<small>Дальше</small>'
     else prompt.textContent=v.interaction
   }
 }
 if(location.hash==='#voyage')action()
 return state
}
