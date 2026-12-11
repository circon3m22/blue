'use strict';
/* One browser wallet per BLUE account. Game-specific claims prevent repeat farming. */
(() => {
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  function create(userId,home,gameId='launcher'){
    const key='blue:aura:v1:'+userId;
    const base=new URL(home,location.href);
    const read=()=>{
      try{
        const data=JSON.parse(localStorage.getItem(key)||'{}');
        return {balance:valid(data.balance)?data.balance:0,goImported:data.goImported===true,
          claims:data.claims&&typeof data.claims==='object'&&!Array.isArray(data.claims)?data.claims:{}};
      }catch{return {balance:0,goImported:false,claims:{}};}
    };
    const emit=(balance,delta=0)=>window.dispatchEvent(new CustomEvent('blue:aura',{detail:{userId,balance,delta}}));
    function write(data,delta=0,notify=false){
      try{localStorage.setItem(key,JSON.stringify(data));}catch{return null;}
      emit(data.balance,delta);
      if(notify&&delta>0&&gameId!=='launcher')celebrate(delta,base);
      return data.balance;
    }
    function change(delta){
      if(!Number.isSafeInteger(delta))return null;
      const data=read(),next=data.balance+delta;
      if(!valid(next))return null;
      if(!delta)return data.balance;
      data.balance=next;
      return write(data,delta,true);
    }
    function importGo(amount){
      const data=read();
      if(data.goImported)return data.balance;
      if(!valid(amount)||!valid(data.balance+amount))return data.balance;
      data.goImported=true;data.balance+=amount;
      return write(data)||0;
    }
    function claim(levelKey,amount,limit=1){
      if(!valid(amount)||!amount||!Number.isSafeInteger(limit)||limit<1)return 0;
      const data=read(),claimKey=gameId+':'+String(levelKey);
      const n=valid(data.claims[claimKey])?data.claims[claimKey]:0;
      if(n>=limit||!valid(data.balance+amount))return 0;
      data.claims[claimKey]=n+1;data.balance+=amount;
      return write(data,amount,true)===null?0:amount;
    }
    return {balance:()=>read().balance,change,importGo,claim};
  }
  const queue=[];
  let active=false;
  function celebrate(amount,base){
    queue.push({amount,base});
    if(!active)setTimeout(runReward,100);
  }
  async function runReward(){
    if(active||!queue.length||!document.body)return;
    active=true;
    const {amount,base}=queue.shift();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const style=document.createElement('style');
    style.textContent='.blue-aura-reward::backdrop{background:transparent!important;pointer-events:none!important}.blue-aura-reward{background:transparent!important;border:0!important;box-shadow:none!important;outline:0!important}';
    document.head.append(style);
    const toast=document.createElement('div');
    toast.className='blue-aura-reward';toast.setAttribute('popover','manual');toast.setAttribute('role','status');
    toast.setAttribute('aria-label','Получено '+amount+' AURA');
    toast.style.cssText='position:fixed;inset:max(12px,env(safe-area-inset-top)) auto auto max(12px,env(safe-area-inset-left));z-index:2147483647;margin:0;padding:0;display:flex;align-items:center;gap:4px;pointer-events:none;color:white;background:transparent;overflow:visible;font:600 clamp(25px,4vw,36px)/1 system-ui,sans-serif;letter-spacing:-.04em';
    const visual=document.createElement('div');visual.style.cssText='position:relative;width:96px;height:96px;flex:none;pointer-events:none';
    const icon=document.createElement('img');icon.src=new URL('aura-icon.svg',base).href;icon.alt='';
    icon.style.cssText='position:absolute;inset:10%;width:80%;height:80%;object-fit:contain;opacity:1';
    const frame=document.createElement('iframe');frame.title='AURA';frame.setAttribute('aria-hidden','true');
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;pointer-events:none;opacity:0';
    const number=document.createElement('span');number.style.cssText='display:block;min-width:2ch;font-variant-numeric:tabular-nums;text-shadow:0 1px 5px #000b,0 0 2px #000;white-space:nowrap';
    number.textContent='+1';visual.append(icon,frame);toast.append(visual,number);document.body.append(toast);
    try{toast.showPopover();}catch{toast.removeAttribute('popover');}
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const animate=(node,keyframes,options)=>{if(!reduced&&node.animate)return node.animate(keyframes,options)};
    let ready=false;
    const receive=event=>{
      if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='blue-aura-ready'||event.data.fallback)return;
      ready=true;frame.style.opacity='1';icon.style.opacity='0';
    };
    addEventListener('message',receive);frame.src=new URL('frog-orb.html?mode=reward',base).href;
    animate(toast,[{opacity:0,transform:'translateX(-22px)'},{opacity:1,transform:'translateX(0)'}],{duration:280,easing:'cubic-bezier(.16,1,.3,1)',fill:'both'});
    try{
      for(let i=0;i<20&&!ready;i++)await wait(65);
      const interval=Math.max(65,Math.min(190,1800/Math.max(1,amount)));
      for(let value=1;value<=amount;value++){
        number.textContent='+'+value;
        if(ready)frame.contentWindow?.postMessage({type:'blue-aura-pulse'},location.origin);
        else animate(icon,[{transform:'scale(1)'},{transform:'scale(1.09)',offset:.35},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});
        animate(number,[{transform:'translateY(4px)',opacity:.6},{transform:'translateY(0)',opacity:1}],{duration:Math.min(160,interval),easing:'ease-out'});
        await wait(interval);
      }
      await wait(1000);
      const out=animate(toast,[{opacity:1,transform:'translateX(0)'},{opacity:0,transform:'translateX(-12px)'}],{duration:220,easing:'ease-in',fill:'forwards'});
      if(out)await out.finished.catch(()=>{});
    }finally{
      removeEventListener('message',receive);toast.remove();style.remove();active=false;
      if(queue.length)void runReward();
    }
  }
  window.BlueAura={create};
})();
