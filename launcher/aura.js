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
  let pending=0,toast,frame,number,displayed=0,target=0,timer,hideTimer,ready=false,readyDeadline=0;
  function celebrate(amount,base){
    pending+=amount;
    // Delay until completion dialog is in the top layer; use its own top-layer popover.
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(!document.body)return;
      if(!toast){
        toast=document.createElement('div');toast.setAttribute('popover','manual');toast.setAttribute('role','status');
        toast.style.cssText='position:fixed;inset: max(8px,env(safe-area-inset-top)) auto auto max(8px,env(safe-area-inset-left));z-index:2147483647;margin:0;border:0;padding:0 12px 0 0;display:none;align-items:center;gap:0;pointer-events:none;background:#100921e8;color:#fff4ff;border-radius:20px;box-shadow:0 10px 40px #17052666;font:600 26px/1.1 system-ui;max-width:calc(100vw - 16px)';
        number=document.createElement('div');number.style.cssText='min-width:78px;font-variant-numeric:tabular-nums;text-shadow:0 0 18px #f73d7f';
        document.body.append(toast);
      }
      if(!frame){
        frame=document.createElement('iframe');frame.title='AURA';frame.setAttribute('aria-hidden','true');
        frame.style.cssText='display:block;width:130px;height:110px;border:0;background:transparent;pointer-events:none;flex:none';
        frame.src=new URL('frog-orb.html?mode=reward',base).href;
        toast.prepend(frame);toast.append(number);
        ready=false;readyDeadline=performance.now()+2200;
      }
      if(toast.style.display==='none'){displayed=0;target=0;}
      toast.style.display='flex';
      try{if(toast.matches(':popover-open'))toast.hidePopover();toast.showPopover();}catch{}
      target+=pending;pending=0;
      number.textContent='+'+displayed+' AURA';
      clearInterval(toast._count);clearTimeout(hideTimer);
      const pulse=()=>{try{frame?.contentWindow?.postMessage({type:'blue-aura-pulse'},location.origin)}catch{}};
      toast._count=setInterval(()=>{
        if(!ready&&performance.now()<readyDeadline)return;
        if(displayed<target){displayed++;number.textContent='+'+displayed+' AURA';pulse();}
        if(displayed>=target){
          clearInterval(toast._count);
          hideTimer=setTimeout(()=>{
            try{toast.hidePopover()}catch{}
            toast.style.display='none';frame?.remove();frame=null;ready=false;
          },1400);
        }
      },Math.max(30,Math.min(150,1600/Math.max(1,target-displayed))));
      pulse();
    },80);
  }
  addEventListener('message',event=>{
    if(event.origin===location.origin&&event.source===frame?.contentWindow&&event.data?.type==='blue-aura-ready'){
      ready=true;frame.contentWindow.postMessage({type:'blue-aura-pulse'},location.origin);
    }
  });
  window.BlueAura={create};
})();
