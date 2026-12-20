import {skebob} from '../island/skebob';
import {createRoot} from 'react-dom/client';
import {useLayoutEffect,useRef,useState} from 'react';
import {Actor} from './actor';
import {Scene} from './scene';
import {selection,stageStorage} from './stages';
import {Exploration} from './exploration';
import {Rescue} from './rescue';
import {World} from './world';
import {AudioScene} from './sound';
import {Controls} from './controls';
import {height} from './coast';
import {Chart} from './chart';
import {HUD,PausePanel} from './hud';
import {GameModal} from '../go/app/game-modal';
import './lab.css';

const get=(id:string)=>document.getElementById(id)!;
function boot(setPaused:(state:boolean)=>void,setChart:(world:World|null)=>void){
  function island(){
    const w=new World(false);
    if(location.hash==='#island'){
      w.rescue=new Rescue(w,false,selection?stageStorage(selection):undefined);
      if(!selection)try{localStorage.setItem('knopik-snow-crossing-film-v1','completed')}catch{}
    }
    let storage:Storage|undefined;
    try{if(!selection)storage=localStorage}catch{}
    w.exploration=new Exploration(storage);w.exploration.visit(w);
    return w;
  }
  const scene=new Scene(get('world'),island());
  const sound=new AudioScene();
  const settings='knopik-snow-preferences';
  try{sound.mute(JSON.parse(localStorage.getItem(settings)??'{}').sound===false)}catch{}
  let paused=false;
  const hud=get('hud'),health=get('health');
  const controls=new Controls(scene,command,()=>sound.start(),()=>!paused);
  function sync(){
    scene.world.emit=sound.play;
    hud.dataset.winter=String(scene.world.winter);
    hud.dataset.mute=String(sound.muted);
    setPaused(paused);
    hud.inert=paused;
    get('mute').setAttribute('aria-label',sound.muted?'Включить звук':'Выключить звук');
  }
  function command(id:string){

    if(id==='mute'){
      sound.mute(!sound.muted);sound.start();
      try{
        const saved=JSON.parse(localStorage.getItem(settings)??'{}');
        localStorage.setItem(settings,JSON.stringify({...saved,sound:!sound.muted}));
      }catch{}
    }
    else{
      if(id==='map'&&!paused&&scene.world.patrol)scene.world.patrol.offerMap=false;
      setChart(id==='map'&&!paused?scene.world:null);
      if(id==='pause'||id==='map')paused=!paused;
      else paused=false;
      sound.pause(paused);
      controls.clear();
    }
    sync();
  }
  for(const id of ['mute','pause','map'])get(id).onclick=()=>command(id);
  window.addEventListener('keydown',e=>{
    if(!paused||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;

    if(e.code==='KeyP'||e.code==='KeyM'){e.preventDefault();e.stopPropagation();command('pause')}
  },true);
  sync();
  scene.resize();window.addEventListener('resize',()=>scene.resize());
  document.addEventListener('visibilitychange',()=>{controls.clear();sound.pause(paused||document.hidden)});
  let last=performance.now(),lag=0;
  const frame=(now:number)=>{
    const dt=Math.max(0,Math.min(.1,(now-last)*.001));last=now;
    if(!paused){
      const w=scene.world;lag+=dt*(controls.choosing?.12:1);
      while(lag>=1/120){
        const k=controls.sample();w.step(k);k.fire=false;lag-=1/120;
      }
      if(health.getAttribute('aria-valuenow')!==String(w.hp))health.setAttribute('aria-valuenow',String(w.hp));
      const place=get('place'),level=height(w.x,w.y);
      const label=w.room?(w.room.upper?'Фонарная комната':w.room.home.name):level>10?Math.round(level)+' м':'';
      if(place.textContent!==label){place.textContent=label;place.hidden=!label}
      const dest=w.destination;
      if(dest&&!w.room&&Math.hypot(dest.x-w.x,dest.y-w.y)<42)w.destination=undefined;
      get('map').classList.toggle('map-invite',!!w.patrol?.offerMap);
      const quest=w.watch??w.patrol??w.rescue,panel=get('rescue');
      const pilot=!!w.watch?.lensView;
      const ending=w.watch?.stage==='home';
      if(hud.dataset.ending!==String(ending))hud.dataset.ending=String(ending);
      if(hud.dataset.pilot!==String(pilot))hud.dataset.pilot=String(pilot);
      panel.hidden=!quest||quest.stage==='done'||!!w.room&&!w.watch;
      if(quest&&!panel.hidden){
        const [title,detail]=quest.caption(w);
        if(panel.children[0].textContent!==title)panel.children[0].textContent=title;
        if(panel.children[1].textContent!==detail)panel.children[1].textContent=detail;
        const meter=get('frequency');
        const signal=w.rescue;
        meter.hidden=!signal?.signaling||!signal.prompt(w);
        if(signal&&!meter.hidden){
          meter.style.setProperty('--needle',signal.needle*100+'%');
          meter.dataset.hit=String(signal.aligned);
        }
        const portrait=get('skebob') as HTMLCanvasElement;
        const speaking=title.includes('СКЕБОБ')||detail.startsWith('Скебоб');
        portrait.hidden=!speaking;
        if(speaking&&portrait.dataset.frame!==String(Math.floor(w.time*16))){
          portrait.dataset.frame=String(Math.floor(w.time*16));
          const g=portrait.getContext('2d')!;
          g.clearRect(0,0,96,96);
          skebob(g,43,99,w.time,'speak',1,1.35);
        }
      }
      scene.paint(dt);
      sound.tick(w,dt);
      const mode=w.swimming?'swim':w.roll?'roll':w.jump?'jump':w.punch?'punch':w.armed?'aim':'walk';
      if(hud.dataset.mode!==mode){hud.dataset.mode=mode;scene.root.dataset.mode=mode}
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return command;
}
function App(){
 const [chart,setChart]=useState<World|null>(null);
 const [paused,setPaused]=useState(false);
 const command=useRef<(id:string)=>void>(()=>{});
 useLayoutEffect(()=>{command.current=boot(setPaused,setChart)},[]);
 const resume=()=>command.current('pause');
 return <>
 <div id="world"><canvas id="base"/><canvas id="props"/><Actor/><canvas id="foam"/><canvas id="canopy"/><canvas id="front"/></div>
 <HUD/>
 <aside id="rescue" hidden={paused} style={{display:paused?'none':undefined}}>
   <strong/><span/><canvas id="skebob" width="96" height="96" hidden/><div id="frequency" hidden><i/></div>
 </aside>
 {paused&&<GameModal className={chart?"map-overlay":"game-overlay"} label={chart?"Карта Корды":"Пауза"} onDismiss={resume} hideFrameRate>
   {chart?<Chart world={chart} close={resume}/>:<PausePanel onResume={resume}/>}
 </GameModal>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>);
