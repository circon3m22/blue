'use strict';
/* Supabase is authoritative. Only unconfirmed positive operations are queued locally. */
(() => {
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  const legacyPrefix = 'blue:aura:v1:';
  function clearLegacy(){
    try{
      for(let i=localStorage.length-1;i>=0;i--){
        const key=localStorage.key(i);
        if(key?.startsWith(legacyPrefix))localStorage.removeItem(key);
      }
    }catch{/* Other saves and settings are never touched. */}
  }
  clearLegacy();
  function validReward(action,units,key){
    if(!Number.isSafeInteger(units)||units<=0||typeof key!=='string')return false;
    switch(action){
      case 'tap_exchange': case 'go_exchange': case 'go_adventure': case 'go_case': return units===1&&key==='';
      case 'irbis_level': return /^(base|lite|hard):([1-9]|1[0-9]|2[0-5])$/.test(key)&&units<=({base:4,lite:1,hard:15})[key.split(':')[0]];
      case 'blue_level': return units===1&&/^level:[0-9]$/.test(key);
      case 'ottisk_chapter': return units===1&&/^chapter:(1|2|3|7|9|10|11|12|13|15|16)$/.test(key);
      default: return false;
    }
  }
  function create(userId,client,gameId='launcher'){
    const prefix='blue:aura:pending:v2:'+userId+':';
    let balance=null,active=true,busy=null,io=Promise.resolve();
    const queue=new Map(),settled=new Map();
    const update=(value,delta=0)=>{
      if(!active||!valid(value))return;
      if(value===balance&&!delta)return;
      balance=value;
      window.dispatchEvent(new CustomEvent('blue:aura',{detail:{userId,balance,delta}}));
      if(delta>0&&gameId!=='launcher')celebrate();
    };
    function queued(){
      try{
        for(let i=0;i<localStorage.length;i++){
          const key=localStorage.key(i);
          if(!key?.startsWith(prefix))continue;
          try{
            const op=JSON.parse(localStorage.getItem(key)||'null');
            if(op?.id===key.slice(prefix.length)&&validReward(op.action,op.units,op.key))queue.set(op.id,op);
          }catch{/* Skip an invalid pending entry, not other rewards. */}
        }
      }catch{/* In-memory pending operations can still be submitted. */}
      return queue;
    }
    function remove(id){
      queue.delete(id);
      try{localStorage.removeItem(prefix+id);}catch{}
    }
    async function apply(op){
      if(!active||!client)return null;
      try{
        const {data,error}=await client.rpc('blue_aura_apply',{
          p_account:userId,p_id:op.id,p_action:op.action,p_key:op.key,p_units:op.units
        });
        if(error||!data||!valid(data.balance))return null;
        update(data.balance,data.fresh&&data.delta>0?data.delta:0);
        return data;
      }catch{return null;}
    }
    function serialize(fn){
      const operation=io.then(fn);
      io=operation.catch(()=>{});
      return operation;
    }
    function refresh(){
      if(busy)return busy;
      if(!active||!client||navigator.onLine===false)return Promise.resolve();
      busy=serialize(async()=>{
        for(const [id,op] of queued()){
          if(!active)return;
          const result=await apply(op);
          if(!result)break;
          if(settled.has(id))settled.set(id,result.fresh?result.delta:0);
          remove(id);
        }
        if(!active)return;
        try{
          const {data,error}=await client.rpc('blue_aura_wallet',{p_account:userId});
          if(!error)update(data);
        }catch{/* Keep the last confirmed value while disconnected. */}
      }).finally(()=>{busy=null;});
      return busy;
    }
    function defer(action,units,key=''){
      if(!active||!client||!validReward(action,units,key))return null;
      const op={id:crypto.randomUUID(),action,key,units};
      try{localStorage.setItem(prefix+op.id,JSON.stringify(op));}catch{return null;}
      queue.set(op.id,op);
      void refresh();
      return op;
    }
    function buySkin(key){
      const op={id:crypto.randomUUID(),action:'go_skin',key,units:0};
      return serialize(async()=>{
        if(navigator.onLine===false)return null;
        return apply(op);
      });
    }
    const wake=()=>{void refresh();};
    const shown=()=>{if(!document.hidden)wake();};
    ['online','focus','pageshow'].forEach(event=>addEventListener(event,wake));
    document.addEventListener('visibilitychange',shown);
    const interval=setInterval(shown,15000);
    // Supabase auth callbacks run under its session lock.
    setTimeout(wake,0);
    return {
      balance:()=>balance,refresh,
      earn:(action,units)=>Boolean(defer(action,units)),
      claim:(key,units)=>{
        const action=({ 'irbis-game':'irbis_level','blue-game':'blue_level',ottisk:'ottisk_chapter' })[gameId];
        if(!action)return Promise.resolve(0);
        const op=defer(action,units,key);
        if(!op||navigator.onLine===false)return Promise.resolve(0);
        settled.set(op.id,0);
        return refresh().then(()=>{const amount=settled.get(op.id)||0;settled.delete(op.id);return amount;});
      },
      buySkin,
      close(){
        active=false;clearInterval(interval);
        ['online','focus','pageshow'].forEach(event=>removeEventListener(event,wake));
        document.removeEventListener('visibilitychange',shown);
      }
    };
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
