import {createRoot} from 'react-dom/client';
import {useLayoutEffect,useRef,useState} from 'react';
import {Actor,DriverSheet} from './actor';
import {Scene} from './scene';
import {World} from './world';
import {AudioScene} from './sound';
import {Controls} from './controls';
import {HUD,PausePanel} from './hud';
import {GameModal} from '../go/app/game-modal';
import './lab.css';

const get=(id:string)=>document.getElementById(id)!;
function boot(setPaused:(state:boolean)=>void){
  const scene=new Scene(get('world'),new World(false));
  const sound=new AudioScene();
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
    if(id==='snow'){location.hash='snow';return}
    if(id==='mute'){sound.mute(!sound.muted);sound.start()}
    else{
      if(id==='pause')paused=!paused;
      else{
        if(id==='reset')scene.reset(new World(false));
        paused=false;
      }
      sound.pause(paused);
      controls.clear();
    }
    sync();
  }
  for(const id of ['mute','pause'])get(id).onclick=()=>command(id);
  window.addEventListener('keydown',e=>{
    if(!paused||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Digit2')command('snow');
    if(e.code==='Digit1'||e.code==='KeyP'){e.preventDefault();e.stopPropagation();command('pause')}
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
 const [paused,setPaused]=useState(false);
 const command=useRef<(id:string)=>void>(()=>{});
 useLayoutEffect(()=>{command.current=boot(setPaused)},[]);
 const resume=()=>command.current('pause');
 return <>
 <DriverSheet/><div id="world"><canvas id="base"/><canvas id="props"/><Actor/><canvas id="front"/></div>
 <HUD/>
 {paused&&<GameModal className="game-overlay" label="Пауза" onDismiss={resume} hideFrameRate>
   <PausePanel onResume={resume} onRestart={()=>command.current('reset')}/>
 </GameModal>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>);
