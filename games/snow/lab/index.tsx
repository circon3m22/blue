import {createRoot} from 'react-dom/client';
import {useLayoutEffect} from 'react';
import {Actor} from './actor';
import {Scene} from './scene';
import {World} from './world';
import {AudioScene} from './sound';
import {Controls} from './controls';
import {HUD} from './hud';
import './lab.css';

const get=(id:string)=>document.getElementById(id)!;
function boot(){
  const scene=new Scene(get('world'),new World(false));
  const sound=new AudioScene();
  let paused=false;
  const hud=get('hud'),health=get('health');
  const controls=new Controls(scene,command,()=>sound.start());
  function sync(){
    scene.world.emit=sound.play;
    hud.dataset.winter=String(scene.world.winter);
    hud.dataset.mute=String(sound.muted);
    get('help').hidden=!paused;
    get('beach').setAttribute('aria-pressed',String(!scene.world.winter));
    get('snow').setAttribute('aria-pressed',String(scene.world.winter));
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
  for(const id of ['mute','reset','pause','beach','snow','resume'])get(id).onclick=()=>command(id==='resume'?'pause':id);
  sync();
  scene.resize();window.addEventListener('resize',()=>scene.resize());
  document.addEventListener('visibilitychange',()=>{controls.clear();sound.pause(paused||document.hidden)});
  let last=performance.now(),lag=0;
  const frame=(now:number)=>{
    const dt=Math.max(0,Math.min(.1,(now-last)*.001));last=now;
    if(!paused){
      const w=scene.world;lag+=dt;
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
}
function App(){
 useLayoutEffect(boot,[]);
 return <>
 <div id="world"><canvas id="base"/><canvas id="props"/><Actor/><canvas id="front"/></div>
 <HUD/>
 </>
}
createRoot(document.getElementById('root')!).render(<App/>);
