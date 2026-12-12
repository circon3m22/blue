'use strict';
/* One browser wallet per BLUE account. Game-specific claims prevent repeat farming. */
(() => {
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  function create(userId,home,gameId='launcher'){
    const key='blue:aura:v1:'+userId;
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
      if(notify&&delta>0&&gameId!=='launcher')celebrate();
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
  // One short bottom-edge effect, independent of the awarded amount.
  const REWARD_DURATION=2000;
  let rewardPending=false,rewardActive=false;
  function celebrate(){
    if(rewardPending||rewardActive)return;
    rewardPending=true;
    setTimeout(()=>{
      rewardPending=false;
      if(rewardActive||!document.body||document.hidden)return;
      showReward();
    },60);
  }
  const rewardStyle = `
    .blue-aura-edge {
      position:fixed;inset:auto 0 0 0;width:100%;height:clamp(92px,27dvh,242px);
      z-index:2147483647;margin:0;padding:0;max-width:none;max-height:none;
      overflow:hidden;border:0;background:transparent;pointer-events:none;
      transform-origin:50% 100%;animation:blue-aura-rise ${REWARD_DURATION}ms both;
    }
    .blue-aura-edge::backdrop {background:transparent;pointer-events:none}
    .blue-aura-edge::before,.blue-aura-edge::after {content:"";position:absolute;pointer-events:none;inset:0}
    .blue-aura-edge::before {
      inset:0 -10%;
      background:
        radial-gradient(ellipse at 18% 104%,#ffb541b0 0%,#ec4f2e65 29%,transparent 68%),
        radial-gradient(ellipse at 63% 110%,#ff3aba9e 0%,#ee476d5c 32%,transparent 69%),
        radial-gradient(ellipse at 91% 112%,#fff09abf 0%,#fb842c60 32%,transparent 67%);
      animation:blue-aura-drift ${REWARD_DURATION}ms ease-in-out both;
    }
    .blue-aura-edge::after {
      background:linear-gradient(to top,#ffd088cc 0%,#ff7b5d75 10%,#f752a433 34%,transparent 77%);
    }
    @keyframes blue-aura-rise {
      0% {opacity:0;transform:scaleY(.38)}
      25% {opacity:.95;transform:scaleY(.98)}
      53% {opacity:.78;transform:scaleY(1.05)}
      100% {opacity:0;transform:scaleY(.72)}
    }
    @keyframes blue-aura-drift {from {transform:translateX(-7%)} to {transform:translateX(7%)}}
    @keyframes blue-aura-fade {0%,100% {opacity:0} 35% {opacity:.72}}
    @media(prefers-reduced-motion:reduce) {
      .blue-aura-edge {animation-name:blue-aura-fade}
      .blue-aura-edge::before {animation:none}
    }
  `;
  function showReward(){
    rewardActive=true;
    const style=document.createElement('style');
    style.textContent=rewardStyle;
    document.head.append(style);
    const overlay=document.createElement('div');
    overlay.className='blue-aura-edge';
    overlay.setAttribute('popover','manual');
    overlay.setAttribute('aria-hidden','true');
    (document.fullscreenElement||document.body).append(overlay);
    try{overlay.showPopover();}catch{
      overlay.removeAttribute('popover');
      const dialogs=document.querySelectorAll('dialog[open]');
      dialogs[dialogs.length-1]?.append(overlay);
    }
    const finish=()=>{
      clearTimeout(timer);
      overlay.remove();
      style.remove();
      rewardActive=false;
    };
    overlay.addEventListener('animationend',finish,{once:true});
    const timer=setTimeout(finish,REWARD_DURATION+150);
  }
  window.BlueAura={create};
})();
