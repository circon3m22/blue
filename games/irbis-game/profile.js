"use strict";

window.createIrbisProfile = () => {
  const progressKey="irbis.base.level.v1.";
  const settingsKey="irbis.settings.v1";
  const walletKey="irbis.coins.v1";
  const rewardLimit=3;
  const rewardCaps={base:4,lite:1,hard:15};
  const defaults={music:100,effects:100,transitions:true,refraction:true,proclick:true};
  const clamp=value=>Math.max(0,Math.min(100,Math.round(value)));
  const read=(key,fallback=null)=>{
    try {return (window.BLUE_GAME_STORAGE??window.localStorage).getItem(key);} catch {return fallback;}
  };
  const write=(key,value)=>{
    try {(window.BLUE_GAME_STORAGE??window.localStorage).setItem(key,value);return true;} catch {return false;}
  };
  function parseSettings(raw) {
    let value;
    try {value=JSON.parse(raw);} catch {return {...defaults};}
    if(!value || typeof value!=="object")return {...defaults};
    return {
      music:Number.isFinite(value.music)?clamp(value.music):defaults.music,
      effects:Number.isFinite(value.effects)?clamp(value.effects):defaults.effects,
      transitions:typeof value.transitions==="boolean"?value.transitions:defaults.transitions,
      refraction:typeof value.refraction==="boolean"?value.refraction:defaults.refraction,
      proclick:typeof value.proclick==="boolean"?value.proclick:defaults.proclick
    };
  }
  const validLevel=value=>Number.isInteger(value) && value>=1 && value<=25;
  let wallet={},walletInMemory=false;
  function coinBalance(){
    if(window.BLUE_AURA)return window.BLUE_AURA.balance()??0;
    if(!walletInMemory){
      try {wallet=JSON.parse(read(walletKey))??{};}
      catch {wallet={};}
      if(typeof wallet!=="object" || Array.isArray(wallet))wallet={};
    }
    let balance=0;
    for(const [mode,cap] of Object.entries(rewardCaps)){
      for(let level=1;level<=25;level++){
        const rewards=wallet[mode]?.[level];
        if(Array.isArray(rewards)){
          for(const amount of rewards.slice(0,rewardLimit)){
            if(Number.isInteger(amount) && amount>0 && amount<=cap)balance+=amount;
          }
        }
      }
    }
    return balance;
  }
  function earnCoins(mode,level,amount){
    const device = window.navigator;
    const mobile = device?.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(device?.userAgent ?? '') ||
      (device?.platform === 'MacIntel' && device.maxTouchPoints > 1) ||
      window.matchMedia?.('(pointer: coarse) and (hover: none)').matches;
    if (mobile) return Promise.resolve(0);
    const cap=rewardCaps[mode];
    if(!Object.hasOwn(rewardCaps,mode) || !validLevel(level) || !Number.isInteger(amount) || amount<1 || amount>cap){
      return Promise.resolve(0);
    }
    if(window.BLUE_AURA){
      return window.BLUE_AURA.claim(mode+':'+level,amount);
    }
    const deposit=()=>{
      coinBalance();
      const history=wallet[mode]?.[level];
      const rewards=Array.isArray(history)?history.filter(value=>Number.isInteger(value) && value>0 && value<=cap):[];
      if(rewards.length>=rewardLimit)return 0;
      wallet[mode]={...wallet[mode],[level]:[...rewards,amount]};
      if(!walletInMemory && !write(walletKey,JSON.stringify(wallet)))walletInMemory=true;
      return amount;
    };
    const locks=window.navigator?.locks;
    return locks?locks.request(walletKey,deposit).catch(deposit):Promise.resolve(deposit());
  }
  const params=()=>new URLSearchParams(window.location?.hash.slice(1)??"");
  const fromUrl=Number(params().get("level"));
  let unlocked=validLevel(fromUrl)?fromUrl:1;
  const settingsUnavailable=Symbol();
  let storedSettings=read(settingsKey,settingsUnavailable);
  let settings=parseSettings(storedSettings===settingsUnavailable?null:storedSettings);
  function refreshSettings(key=null) {
    // The launcher stores preferences in the current account's game namespace.
    const account=window.BLUE_PLATFORM_ACCOUNT;
    const persistedKey=account?`blue:save:${account}:irbis-game:${settingsKey}`:settingsKey;
    if(key!==null && key!==persistedKey)return false;
    const raw=read(settingsKey,settingsUnavailable);
    if(raw===settingsUnavailable || raw===storedSettings)return false;
    storedSettings=raw;
    const next=parseSettings(raw);
    if(!Object.keys(defaults).some(name=>next[name]!==settings[name]))return false;
    settings=next;
    return true;
  }
  function refresh() {
    for(let n=25;n>unlocked;n--){
      if(read(progressKey+n)==="1"){
        unlocked=n;
        break;
      }
    }
    return unlocked;
  }
  function preserveUrl(level) {
    if(!window.location)return;
    const hash=params();
    hash.set("level",String(level));
    try {window.history.replaceState(null,"","#"+hash);}
    catch {window.location.hash=hash.toString();}
  }
  function reach(level) {
    if(!validLevel(level) || level<=refresh())return unlocked;
    unlocked=level;
    if(!write(progressKey+level,"1"))preserveUrl(level);
    return unlocked;
  }
  const achievements=()=>window.BLUE_PLATFORM_ACCOUNT?window.BlueOne:null;
  function award(id){
    const gameStore=window.BLUE_GAME_STORAGE;
    return achievements()?.unlock?.("irbis-game",gameStore,id)??false;
  }
  const liteKey=level=>"irbis.lite.cleared.v1."+level;
  function recordLiteWin(level){
    if(!achievements()||!validLevel(level))return;
    if(read(liteKey(level))!=="1")write(liteKey(level),"1");
    for(let n=1;n<=25;n++)if(read(liteKey(n))!=="1")return;
    award("lite-complete");
  }
  if(unlocked>1)write(progressKey+unlocked,"1");
  refresh();
  return {
    unlocked:refresh,
    recordBaseWin(level){
      const ids={1:"base-1",10:"base-10",20:"base-20",25:"base-complete"};
      if(Object.hasOwn(ids,level))award(ids[level]);
    },
    recordLiteWin,
    recordHardWin:()=>award("hard-complete"),
    reach,
    complete(){return write(progressKey+"complete","1");},
    completed:()=>read(progressKey+"complete")==="1",
    coinBalance,earnCoins,
    settings:()=>settings,
    refreshSettings,
    update(name,value){
      // A storage event can arrive after this gesture: merge on the latest saved settings.
      refreshSettings();
      settings=parseSettings(JSON.stringify({...settings,[name]:value}));
      const raw=JSON.stringify(settings);
      if(write(settingsKey,raw))storedSettings=raw;
      return settings;
    }
  };
};
