import {entrance,interact} from './buildings';
import {clamp,DEPTH,hypot} from './math';
import {payloads,slots,allSlots,duelSlots,emptySlots} from './gear';
import {input} from './world';
import type {Scene} from './scene';

export class Controls {
  private life=new AbortController();
  destroy(){this.life.abort();this.clear()}
  value=input();
  keys=new Set<string>();
  private pointer:{x:number;y:number}|null=null;
  private stickX=0;private stickY=0;
  private touchFire=false;
  private brakeId=-1;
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
  private hold=0;
  private group:'gear'|'toss'='gear';
  private dragId=-1;
  private center={x:0,y:0};
  private candidate=-1;
  private gear=document.getElementById('gear-open')!;
  private hud=document.getElementById('hud')!;
  private fire=document.getElementById('fire')!;
  get choosing(){return this.selected>=0}
  private get weapons(){
    const m=this.scene.world.patrol;
    const mission=this.scene.world.watch;
    if(mission?.active)return mission.initial?duelSlots:allSlots.filter(id=>id==='glock'||id==='old'||id==='paw');
    return !m?slots:!m.issued?emptySlots:m.active?duelSlots:allSlots;
  }
  private get spacing(){return this.options.length>4?.62:.8}
  private get options(){return this.group==='gear'?this.weapons:payloads}
  private select(index:number){
    this.selected=index;
    this.menu.querySelectorAll('button').forEach(el=>{
      el.hidden=!this.options.some(id=>id===el.dataset.choice);
      el.setAttribute('aria-pressed',String(el.dataset.choice===this.options[index]));
    });
    const w=this.scene.world;
    w.emit('tool',w.x,w.y,.15,1.8);
  }
  private pick(delta:number,auto:boolean,group=this.choosing?this.group:'gear' as const){
    const w=this.scene.world;
    if(!this.enabled()||w.room||w.swimming||w.buggy?.driving||this.tossing)return;
    if(group==='toss'&&(w.patrol?.active||w.watch?.active))return;
    const same=this.choosing&&this.group===group;
    this.group=group;
    const start=same?this.selected:group==='gear'?this.weapons.indexOf(w.paw?'paw':w.gun):payloads.indexOf(w.bursts.payload);
    this.menu.dataset.group=group;
    this.menu.dataset.count=String(this.options.length);
    this.menu.setAttribute('aria-hidden','false');
    this.gear.setAttribute('aria-expanded',String(group==='gear'));
    this.select((start+this.options.length+delta)%this.options.length);
    this.pointerDown=this.focus=this.touchFire=this.value.fire=false;
    clearTimeout(this.timer);
    if(auto)this.timer=window.setTimeout(()=>this.closePicker(true),940);
  }
  private closePicker(confirm:boolean){
    if(!this.choosing)return;
    clearTimeout(this.timer);
    if(confirm&&this.enabled()){
      const w=this.scene.world;
      if(this.group==='toss')w.bursts.payload=payloads[this.selected];
      else{
        const choice=this.weapons[this.selected];
        w.paw=choice==='paw';w.equip=!w.paw;
        if(choice!=='paw')w.gun=choice;
        else{w.armed=false;w.sinceShot=10}
      }
      w.emit('clack',w.x,w.y,.24);
    }
    this.dragId=this.selected=-1;
    this.menu.setAttribute('aria-hidden','true');
    this.gear.setAttribute('aria-expanded','false');
  }
  private openFan(button:HTMLElement,id:number,group:'gear'|'toss'){
    this.pick(0,false,group);
    if(!this.choosing)return;
    const b=button.getBoundingClientRect(),m=this.menu.getBoundingClientRect();
    const x=b.left+b.width/2,y=b.top+b.height/2;
    this.center={x,y};this.dragId=id;this.candidate=-1;
    this.menu.dataset.fan='true';this.menu.dataset.neutral='true';
    this.menu.style.setProperty('--cx',x-m.left+'px');
    this.menu.style.setProperty('--cy',y-m.top+'px');
    const radius=Math.min(128,x-m.left-50);
    this.options.forEach((key,i)=>{
      const el=this.menu.querySelector<HTMLElement>('[data-choice='+key+']')!;
      const angle=(i-(this.options.length-1)/2)*this.spacing;
      el.style.setProperty('--dx',Math.round(-radius*Math.cos(angle))+'px');
      el.style.setProperty('--dy',Math.round(radius*Math.sin(angle))+'px');
    });
  }
  private slide(e:PointerEvent){
    if(e.pointerId!==this.dragId)return;
    const dx=e.clientX-this.center.x,dy=e.clientY-this.center.y;
    const angle=Math.atan2(dy,-dx);
    const i=Math.round(angle/this.spacing+(this.options.length-1)/2);
    this.candidate=hypot(dx,dy)>29&&i>=0&&i<this.options.length?i:-1;
    this.menu.dataset.neutral=String(this.candidate<0);
    if(this.candidate>=0&&i!==this.selected)this.select(i);
  }
  private finish(e:PointerEvent,tap=false){
    if(e.pointerId!==this.dragId)return;
    this.slide(e);this.dragId=-1;
    if(!tap||this.candidate>=0)this.closePicker(this.candidate>=0);
  }
  clear(){
    clearTimeout(this.hold);this.closePicker(false);
    this.brakeId=-1;this.keys.clear();this.pointerDown=this.focus=this.touchFire=this.touchMove=this.aimOn=false;
    this.scene.world.bursts.cancel();
    this.tossing=this.release=false;this.gesture=null;this.stickX=this.stickY=0;this.value=input();
    for(const node of document.querySelectorAll<HTMLElement>('.pad'))node.style.removeProperty('--stick');
  }
  constructor(private scene:Scene,private command:(id:string)=>void,wake:()=>void,private enabled=()=>true,private canEquip=()=>true){
    const target=scene.root;
    const options={signal:this.life.signal};
    document.getElementById('ride')?.addEventListener('click',()=>{if(this.enabled())this.equip()},options);
    document.getElementById('ammo')?.addEventListener('click',()=>{
      if(this.enabled())scene.world.startReload();
    },options);
    let lastWheel=-Infinity;
    window.addEventListener('wheel',e=>{
      if(!this.enabled()||this.hud.dataset.mode==='ice'||!e.deltaY||e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      if(e.timeStamp-lastWheel<70&&Math.abs(e.deltaY)<45)return;
      lastWheel=e.timeStamp;
      if(this.dragId<0){this.menu.dataset.fan="false";this.pick(Math.sign(e.deltaY),true)}
    },{...options,passive:false});
    let opened=0,moved=false;
    this.gear.addEventListener('pointerdown',e=>{
      if(!this.enabled()||this.choosing||this.tossing)return;
      e.preventDefault();this.gear.setPointerCapture(e.pointerId);
      opened=e.timeStamp;moved=false;
      this.openFan(this.gear,e.pointerId,'gear');
    },options);
    this.gear.addEventListener('pointermove',e=>{this.slide(e);if(this.candidate>=0)moved=true},options);
    this.gear.addEventListener('pointerup',e=>this.finish(e,!moved&&e.timeStamp-opened<260),options);
    const cancelFan=(e:PointerEvent)=>{if(this.dragId===e.pointerId)this.closePicker(false)};
    this.gear.addEventListener('pointercancel',cancelFan,options);
    this.gear.addEventListener('lostpointercapture',cancelFan,options);
    // A quick tap can retarget its synthetic click to the newly opened hub.
    // Only a new press inside the menu can dismiss it or confirm a slot.
    let menuPressed=false;
    this.menu.addEventListener('pointerdown',()=>{menuPressed=this.dragId<0},options);
    this.menu.addEventListener('click',e=>{
      if(this.dragId>=0||(!menuPressed&&e.detail!==0))return;
      menuPressed=false;
      const choice=(e.target as Element).closest('button');
      if(choice)this.selected=this.options.findIndex(id=>id===choice.dataset.choice);
      this.closePicker(this.selected>=0&&!!choice);
    },options);
    window.addEventListener('resize',()=>this.closePicker(false),options);
    window.addEventListener('keydown',e=>{
      if(!this.choosing||e.code==='KeyB')return;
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
      if(this.hud.dataset.mode==='ice'&&!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'].includes(k))return;
      this.keys.add(k);
      if(k==='KeyB'){this.menu.dataset.fan='false';this.pick(1,true,'toss')}
      if(scene.world.buggy?.driving&&['KeyG','KeyQ','Space','KeyF'].includes(k))return;
      if(k==='KeyG')this.tossing=true;
      if(k==='KeyQ')this.value.roll=true;
      if(k==='Space')this.value.jump=true;
      if(k==='KeyF')this.value.punch=true;
      if(k==='KeyE'&&this.canEquip())this.equip();

      if(k==='KeyR')scene.world.startReload();if(k==='KeyM'&&!scene.world.watch?.lensView)command(scene.world.winter?'mute':'map');
      if(k==='Escape'||k==='KeyP'){
        // A newly opened native dialog would also receive this same Escape.
        if(!scene.world.winter)e.preventDefault();
        command('pause');
      }
    },options);
    window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='KeyG'&&this.tossing)this.release=true},options);
    window.addEventListener('blur',()=>this.clear(),options);
    window.addEventListener('pointerdown',e=>{
      wake();scene.touch=e.pointerType==='touch';
      if(scene.touch)this.aimOn=false;
    },{...options,capture:true});
    target.addEventListener('contextmenu',e=>e.preventDefault(),options);
    const steerBoat=(e:PointerEvent)=>{
      if(!scene.world.watch?.lensView||!this.enabled())return false;
      const rect=target.getBoundingClientRect();
      scene.world.watch.boat.aim=Math.max(-1,Math.min(1,((e.clientX-rect.left)/rect.width-.5)/.36));
      return true;
    };
    target.addEventListener('pointerdown',e=>{
      if(steerBoat(e)){target.setPointerCapture(e.pointerId);return}
      if(e.pointerType==='touch'||!this.enabled())return;
      target.setPointerCapture(e.pointerId);
      this.pointer={x:e.clientX,y:e.clientY};this.aimOn=true;
      if(e.button===0){this.pointerDown=true;this.value.fire=true}
      if(e.button===2)this.focus=true;
      if(e.button===1){e.preventDefault();this.tossing=true}
    },options);
    target.addEventListener('pointermove',e=>{
      if(e.buttons&&steerBoat(e))return;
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
    const brake=document.getElementById('brake');
    if(brake){
      brake.addEventListener('pointerdown',e=>{
        if(!this.enabled()||!scene.world.buggy?.driving||this.brakeId>=0)return;
        e.preventDefault();brake.setPointerCapture(e.pointerId);this.brakeId=e.pointerId;
      },options);
      const release=(e:PointerEvent)=>{if(this.brakeId===e.pointerId)this.brakeId=-1};
      brake.addEventListener('pointerup',release,options);
      brake.addEventListener('pointercancel',release,options);
      brake.addEventListener('lostpointercapture',release,options);
    }
    let fireId=-1;
    this.fire.addEventListener('pointerdown',e=>{
      if(!this.enabled()||this.choosing||fireId>=0)return;
      e.preventDefault();this.fire.setPointerCapture(e.pointerId);
      fireId=e.pointerId;this.touchFire=true;this.value.fire=!scene.world.buggy?.driving;this.aimOn=false;
    },options);
    const stopFire=(e:PointerEvent)=>{
      if(fireId===e.pointerId){fireId=-1;this.touchFire=false}
    };
    this.fire.addEventListener('pointerup',stopFire,options);
    this.fire.addEventListener('pointercancel',stopFire,options);
    this.fire.addEventListener('lostpointercapture',stopFire,options);
    const toss=document.getElementById('toss')!;
    const drag=(e:PointerEvent)=>{
      const rect=toss.getBoundingClientRect();
      const x=e.clientX-rect.x-rect.width*.5,y=e.clientY-rect.y-rect.height*.5;
      if(hypot(x,y)>12){clearTimeout(this.hold);this.gesture={x:x*1.22,y:y*1.22}}
    };
    let owner:number|null=null;
    toss.addEventListener('pointerdown',e=>{
      if(!this.enabled()||owner!==null)return;
      e.preventDefault();toss.setPointerCapture(e.pointerId);owner=e.pointerId;
      this.tossing=true;this.gesture=null;
      if(scene.world.patrol?.canThrow)return;
      this.hold=window.setTimeout(()=>{
        if(owner!==e.pointerId||this.gesture||!this.tossing)return;
        this.tossing=false;this.value.toss=null;
        this.openFan(toss,owner,'toss');
      },360);
    },options);
    toss.addEventListener('pointermove',e=>{if(owner===e.pointerId)this.choosing?this.slide(e):drag(e)},options);
    toss.addEventListener('pointerup',e=>{
      if(owner!==e.pointerId)return;
      clearTimeout(this.hold);owner=null;
      if(this.choosing){this.finish(e);return}
      if(this.tossing){drag(e);this.release=true}
    },options);
    const cancel=(e:PointerEvent)=>{
      if(owner!==e.pointerId)return;
      clearTimeout(this.hold);cancelFan(e);owner=null;this.tossing=false;this.gesture=null;
    };
    toss.addEventListener('pointercancel',cancel,options);
    toss.addEventListener('lostpointercapture',cancel,options);
    this.movementPad();
  }
  equip(){
    const w=this.scene.world;
    if(w.watch?.lensView||w.watch?.stage==='tow')return;
    if(w.watch?.use(w)||w.patrol?.use(w)||w.rescue?.use(w)||interact(w)){this.clear();return}
    if(w.buggy&&(w.buggy.driving||w.buggy.nearby(w))){
      this.clear();w.buggy.toggle(w);return;
    }
    if(w.patrol&&!w.patrol.issued)return;
    if(w.armed||w.equip){w.reload=undefined;w.equip=false;w.sinceShot=10}
    else{w.paw=false;w.equip=true}
  }
  private movementPad(){
    const el=document.getElementById('move')!;
    const options={signal:this.life.signal};
    let active=-1;
    const move=(e:PointerEvent)=>{
      if(e.pointerId!==active)return;
      const rect=el.getBoundingClientRect(),dx=e.clientX-rect.x-rect.width*.5,dy=e.clientY-rect.y-rect.height*.5;
      const len=hypot(dx,dy),max=rect.width*.36;
      const span=clamp(len/max),gx=len>5?dx/len*span:0,gy=len>5?dy/len*span:0;
      el.style.setProperty('--stick','translate('+gx*max+'px,'+gy*max+'px)');
      this.stickX=gx;this.stickY=gy;this.touchMove=true;
    };
    el.addEventListener('pointerdown',e=>{
      if(!this.enabled())return;
      e.preventDefault();active=e.pointerId;el.setPointerCapture(active);move(e);
    },options);
    el.addEventListener('pointermove',move,options);
    const stop=(e:PointerEvent)=>{
      if(e.pointerId!==active)return;
      active=-1;el.style.removeProperty('--stick');
      this.stickX=this.stickY=0;this.touchMove=false
    };
    el.addEventListener('pointerup',stop,options);el.addEventListener('pointercancel',stop,options);el.addEventListener('lostpointercapture',stop,options);
  }
  sample(){
    const k=this.value,has=(a:string,b:string)=>+(this.keys.has(a)||this.keys.has(b));
    k.x=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')+this.stickX;
    k.y=has('KeyS','ArrowDown')-has('KeyW','ArrowUp')+this.stickY;
    k.sprint=!!has('ShiftLeft','ShiftRight')||hypot(this.stickX,this.stickY)>.82;
    if(this.hud.dataset.mode==='ice')return k;
    k.fire=!this.scene.world.buggy?.driving&&!this.choosing&&(k.fire||this.pointerDown||this.touchFire||this.keys.has('KeyJ'));
    k.focus=this.focus;
    const {W,H,left,top,world:w}=this.scene;
    const locked=!!w.watch?.active||!!w.patrol?.active&&(!w.patrol.canThrow||w.bursts.flights.length>0);
    const limited=String(locked);
    if(this.hud.dataset.limited!==limited)this.hud.dataset.limited=limited;
    k.stick=this.touchMove;k.gas=this.touchFire&&!!w.buggy?.driving;
    k.brake=this.keys.has('Space')||this.brakeId>=0;
    if(w.buggy){
      const driving=w.buggy.driving;
      const ride=document.getElementById('ride')!;
      const prompt=w.room?w.room.prompt(w):entrance(w)?.name;
      const label=w.watch?.lensView||w.watch?.stage==='tow'?'':w.watch?.prompt(w)||w.patrol?.prompt(w)||w.rescue?.prompt(w)||(prompt?(w.room?prompt:'Войти · '+prompt):w.room?'':driving?'Выйти':w.buggy.nearby(w)?'Сесть в багги':'');
      if(ride.hidden===!!label)ride.hidden=!label;
      const title=ride.querySelector('span')!;
      if(title.textContent!==label)title.textContent=label;
      if(this.hud.dataset.indoor!==String(!!w.room))this.hud.dataset.indoor=String(!!w.room);
      if(this.hud.dataset.driving!==String(driving)){
        this.hud.dataset.driving=String(driving);
        this.fire.setAttribute('aria-label',driving?'Газ':w.paw?'Ударить':'Стрелять');
      }
    }
    const slot=w.paw?'paw':w.gun;
    if(this.hud.dataset.slot!==slot){
      this.hud.dataset.slot=slot;
      this.fire.setAttribute('aria-label',w.buggy?.driving?'Газ':w.paw?'Ударить':'Стрелять');
    }
    if(this.hud.dataset.payload!==w.bursts.payload)this.hud.dataset.payload=w.bursts.payload;
    k.aim=null;k.target=null;
    const scale=this.scene.viewScale;
    const offset=this.pointer&&this.aimOn?{
      x:W*(.5+(this.pointer.x/innerWidth-.5)/scale)+left-w.x,
      y:H*(.5+(this.pointer.y/innerHeight-.5)/scale)+top-w.y
    }:null;
    if(!this.touchFire&&!this.touchMove&&offset){
      const x=offset.x,y=offset.y+15+w.z;
      if(hypot(x,y)>3){
        k.aim=Math.atan2(y/DEPTH,x);
        k.target={x:x+w.x,y:y+w.y-15-w.z};
      }
    }
    // A render tick can occur without a terrain step. Preserve the edge
    // and aim until World.step has actually consumed the release.
    if(locked){this.tossing=this.release=k.release=false;k.toss=null;return k}
    if(k.release)return k;
    k.toss=null;
    if(this.tossing){
      const target=w.patrol?.canThrow?w.patrol.huts.reduce((a,b)=>
        hypot(a.x-w.x,(a.y-w.y)/DEPTH)<hypot(b.x-w.x,(b.y-w.y)/DEPTH)?a:b):null;
      k.toss=this.gesture??offset??(target?{x:target.x-w.x,y:target.y-w.y}:{x:Math.cos(w.angle)*83,y:Math.sin(w.angle)*83*DEPTH});
      if(this.release){k.release=true;this.release=this.tossing=false;this.gesture=null}
    }
    return k;
  }
}
