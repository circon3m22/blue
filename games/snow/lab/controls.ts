import {clamp,DEPTH,hypot} from './math';
import {slots} from './gear';
import {input} from './world';
import type {Scene} from './scene';

export class Controls {
  private life=new AbortController();
  destroy(){this.life.abort();this.clear()}
  value=input();
  keys=new Set<string>();
  private pointer:{x:number;y:number}|null=null;
  private stickX=0;private stickY=0;
  private aim:number|null=null;
  private touchFire=false;
  private pointerDown=false;
  private gesture:{x:number;y:number}|null=null;
  private tossing=false;
  private release=false;
  private focus=false;
  private aimOn=false;
  private touchMove=false;
  private menu=document.getElementById('gear')!;
  private selected=-1;
  private timer=0;
  get choosing(){return this.selected>=0}
  private pick(delta:number,auto:boolean){
    const w=this.scene.world;
    if(!this.enabled()||w.swimming||this.tossing)return;
    const start=this.choosing?this.selected:slots.indexOf(w.gun);
    this.selected=(start+slots.length+delta)%slots.length;
    this.menu.setAttribute('aria-hidden','false');
    this.menu.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===this.selected)));
    this.pointerDown=this.focus=this.touchFire=this.value.fire=false;
    w.emit('tool',w.x,w.y,.15,1.8);
    clearTimeout(this.timer);
    if(auto)this.timer=window.setTimeout(()=>this.closePicker(true),940);
  }
  private closePicker(confirm:boolean){
    if(!this.choosing)return;
    clearTimeout(this.timer);
    if(confirm&&this.enabled()){
      const w=this.scene.world;
      w.gun=slots[this.selected];w.equip=true;
      w.emit('clack',w.x,w.y,.24);
    }
    this.selected=-1;
    this.menu.setAttribute('aria-hidden','true');
  }
  clear(){
    this.closePicker(false);
    this.keys.clear();this.pointerDown=this.focus=this.touchFire=this.touchMove=this.aimOn=false;
    this.scene.world.bursts.cancel();
    this.tossing=this.release=false;this.gesture=null;this.aim=null;this.stickX=this.stickY=0;this.value=input();
    for(const node of document.querySelectorAll<HTMLElement>('.pad'))node.style.removeProperty('--stick');
  }
  constructor(private scene:Scene,private command:(id:string)=>void,wake:()=>void,private enabled=()=>true,private canEquip=()=>true){
    const target=scene.root;
    const options={signal:this.life.signal};
    let lastWheel=-Infinity;
    window.addEventListener('wheel',e=>{
      if(!this.enabled()||!e.deltaY||e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      if(e.timeStamp-lastWheel<70&&Math.abs(e.deltaY)<45)return;
      lastWheel=e.timeStamp;
      this.pick(Math.sign(e.deltaY),true);
    },{...options,passive:false});
    document.getElementById('gear-open')!.addEventListener('click',()=>this.pick(0,false),options);
    this.menu.addEventListener('click',e=>{
      const choice=(e.target as Element).closest('button');
      if(choice)this.selected=slots.findIndex(id=>id===choice.dataset.choice);
      this.closePicker(!!choice);
    },options);
    window.addEventListener('keydown',e=>{
      if(!this.choosing)return;
      if(e.code==='Escape'||e.code==='Enter'||e.code==='ArrowRight'||e.code==='ArrowLeft'){
        e.preventDefault();e.stopImmediatePropagation();
        if(e.code.startsWith('Arrow'))this.pick(e.code==='ArrowLeft'?-1:1,true);
        else this.closePicker(e.code==='Enter');
      }else if(!e.repeat)this.closePicker(true);
    },{...options,capture:true});
    window.addEventListener('keydown',e=>{
      if(!this.enabled())return;
      if(e.metaKey||e.altKey||e.ctrlKey)return;
      wake();
      const k=e.code;
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
      if(e.repeat)return;
      this.keys.add(k);
      if(k==='KeyG')this.tossing=true;
      if(k==='KeyQ')this.value.roll=true;
      if(k==='Space')this.value.jump=true;
      if(k==='KeyF')this.value.punch=true;
      if(k==='KeyE'&&this.canEquip())this.equip();
      if(k==='Digit1')command('beach');if(k==='Digit2')command('snow');
      if(k==='KeyR')command('reset');if(k==='KeyM')command('mute');
      if(k==='Escape'||k==='KeyP'){
        // A newly opened native dialog would also receive this same Escape.
        if(!scene.world.winter)e.preventDefault();
        command('pause');
      }
    },options);
    window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='KeyG'&&this.tossing)this.release=true},options);
    window.addEventListener('blur',()=>this.clear(),options);
    window.addEventListener('pointerdown',wake,options);
    target.addEventListener('contextmenu',e=>e.preventDefault(),options);
    target.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'||!this.enabled())return;
      target.setPointerCapture(e.pointerId);
      this.pointer={x:e.clientX,y:e.clientY};this.aimOn=true;
      if(e.button===0){this.pointerDown=true;this.value.fire=true}
      if(e.button===2)this.focus=true;
      if(e.button===1){e.preventDefault();this.tossing=true}
    },options);
    target.addEventListener('pointermove',e=>{
      if(e.pointerType!=='touch'){this.pointer={x:e.clientX,y:e.clientY};this.aimOn=true}
    },options);
    const up=(e:PointerEvent)=>{
      if(e.button===0)this.pointerDown=false;
      if(e.button===2)this.focus=false;
      if(e.button===1&&this.tossing)this.release=true;
    };
    target.addEventListener('pointerup',up,options);
    target.addEventListener('pointercancel',()=>this.clear(),options);
    const bind=(id:string,action:()=>void)=>{
      document.getElementById(id)!.addEventListener('pointerdown',e=>{e.preventDefault();if(this.enabled())action()},options);
    };
    bind('roll',()=>this.value.roll=true);
    bind('jump',()=>this.value.jump=true);
    bind('melee',()=>this.value.punch=true);
    const toss=document.getElementById('toss')!;
    const drag=(e:PointerEvent)=>{
      const rect=toss.getBoundingClientRect();
      const x=e.clientX-rect.x-rect.width*.5,y=e.clientY-rect.y-rect.height*.5;
      if(hypot(x,y)>6)this.gesture={x:x*1.22,y:y*1.22};
    };
    let owner:number|null=null;
    toss.addEventListener('pointerdown',e=>{
      if(!this.enabled()||owner!==null)return;
      e.preventDefault();toss.setPointerCapture(e.pointerId);owner=e.pointerId;
      this.tossing=true;this.gesture=null;
    },options);
    toss.addEventListener('pointermove',e=>{if(owner===e.pointerId)drag(e)},options);
    toss.addEventListener('pointerup',e=>{
      if(owner!==e.pointerId)return;
      owner=null;
      if(this.tossing){drag(e);this.release=true}
    },options);
    const cancel=(e:PointerEvent)=>{
      if(owner!==e.pointerId)return;
      owner=null;this.tossing=false;this.gesture=null;
    };
    toss.addEventListener('pointercancel',cancel,options);
    toss.addEventListener('lostpointercapture',cancel,options);
    this.pad('move',false);this.pad('fire',true);
  }
  equip(){
    const w=this.scene.world;
    if(w.armed||w.equip){w.equip=false;w.sinceShot=10}
    else w.equip=true;
  }
  private pad(id:string,aiming:boolean){
    const el=document.getElementById(id)!;
    const options={signal:this.life.signal};
    let active=-1;
    const move=(e:PointerEvent)=>{
      if(e.pointerId!==active)return;
      const rect=el.getBoundingClientRect(),dx=e.clientX-rect.x-rect.width*.5,dy=e.clientY-rect.y-rect.height*.5;
      const len=hypot(dx,dy),max=rect.width*.36;
      const span=clamp(len/max),gx=len>5?dx/len*span:0,gy=len>5?dy/len*span:0;
      el.style.setProperty('--stick','translate('+gx*max+'px,'+gy*max+'px)');
      if(aiming){
        if(len>6)this.aim=Math.atan2(gy/DEPTH,gx);
        this.touchFire=true;
      }else{this.stickX=gx;this.stickY=gy;this.touchMove=true}
    };
    el.addEventListener('pointerdown',e=>{
      if(!this.enabled())return;
      e.preventDefault();active=e.pointerId;el.setPointerCapture(active);move(e);
      if(aiming)this.value.fire=true;
    },options);
    el.addEventListener('pointermove',move,options);
    const stop=(e:PointerEvent)=>{
      if(e.pointerId!==active)return;
      active=-1;el.style.removeProperty('--stick');
      if(aiming){this.aim=null;this.touchFire=false}
      else{this.stickX=this.stickY=0;this.touchMove=false}
    };
    el.addEventListener('pointerup',stop,options);el.addEventListener('pointercancel',stop,options);
  }
  sample(){
    const k=this.value,has=(a:string,b:string)=>+(this.keys.has(a)||this.keys.has(b));
    k.x=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')+this.stickX;
    k.y=has('KeyS','ArrowDown')-has('KeyW','ArrowUp')+this.stickY;
    k.sprint=!!has('ShiftLeft','ShiftRight')||hypot(this.stickX,this.stickY)>.82;
    k.fire=k.fire||this.pointerDown||this.touchFire||this.keys.has('KeyJ');
    k.focus=this.focus;
    const {W,H,left,top,world:w}=this.scene;
    k.aim=this.aim;
    if(!this.touchFire&&!this.touchMove&&this.aimOn&&this.pointer){
      const x=this.pointer.x*W/innerWidth+left-w.x,y=this.pointer.y*H/innerHeight+top-w.y+15+w.z;
      if(hypot(x,y)>3)k.aim=Math.atan2(y/DEPTH,x);
    }
    // A render tick can occur without a terrain step. Preserve the edge
    // and aim until World.step has actually consumed the release.
    if(k.release)return k;
    k.toss=null;
    if(this.tossing){
      const offset=this.pointer&&this.aimOn?{x:this.pointer.x*W/innerWidth+left-w.x,y:this.pointer.y*H/innerHeight+top-w.y}:null;
      k.toss=this.gesture??offset??{x:Math.cos(w.angle)*83,y:Math.sin(w.angle)*83*DEPTH};
      if(this.release){k.release=true;this.release=this.tossing=false;this.gesture=null}
    }
    return k;
  }
}
