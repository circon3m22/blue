"use strict";

window.createIrbisShell = (profile,actions) => {
  const byId=id=>document.getElementById(id);
  const game=byId("game");
  const sections={home:byId("launcher"),levels:byId("levels"),settings:byId("settings"),game:byId("viewport"),ending:byId("ending")};
  const modeButtons=byId("game-mode").querySelectorAll("button");
  const play=byId("play");
  const resume=byId("continue");
  const fullscreen=byId("fullscreen");
  const fullscreenStatus=byId("fullscreen-status");
  const retry=byId("retry-hard");
  const grid=byId("level-grid");
  const achievements=byId("achievements");
  const coinCount=byId("coin-count");
  const coinReward=byId("coin-reward");
  const rewardEmblem=byId("coin-reward-emblem");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const settingsTabs=["sound","display"].map(name=>({
    name, button:byId("settings-"+name+"-tab"), panel:byId("settings-"+name)
  }));
  const gridButtons=[];
  let mode="base";
  let page="home";
  let rewardTimer,rewardMotion,emblemMotion;

  for(let n=1;n<=25;n++){
    const button=document.createElement("button");
    button.type="button";
    button.className="level-button";
    button.textContent=String(n);
    button.addEventListener("click",()=>actions.openLevel(n));
    grid.append(button);
    gridButtons.push(button);
  }
  function update(){
    const unlocked=profile.unlocked();
    refreshCoins();
    game.dataset.transitions=String(profile.settings().transitions);
    for(const button of modeButtons)button.setAttribute("aria-pressed",String(button.dataset.mode===mode));
    resume.hidden=mode!=="base" || unlocked===1;
    resume.textContent=`Продолжить с уровня ${unlocked}`;
    byId("levels-title").textContent=mode==="lite"?"LITE РЕЖИМ":"BASE РЕЖИМ";
    gridButtons.forEach((button,index)=>{
      const n=index+1;
      button.disabled=mode==="base" && n>unlocked;
      button.setAttribute("aria-label",button.disabled?`Уровень ${n}, закрыт`:`Уровень ${n}`);
    });
  }
  function show(next,{focus=true}={}) {
    page=next;
    for(const [name,node] of Object.entries(sections))node.hidden=name!==next;
    if(next==="home" || next==="levels")update();
    if(!focus)return;
    if(next==="home")play.focus();
    else if(next==="levels")byId("levels-title").focus();
    else if(next==="settings")sections.settings.querySelector("h2").focus();
    else if(next==="ending")byId("ending-title").focus();
  }
  function setMode(next){
    mode=next;
    game.dataset.mode=next;
    update();
  }
  function setLoadState(state){
    if(state)play.dataset.loadState=state;
    else delete play.dataset.loadState;
    play.textContent=state==="loading"?"Загрузка…":state==="failed"?"Повторить загрузку":"Играть";
    play.setAttribute("aria-busy",String(state==="loading"));
  }
  function refreshCoins(){
    const balance=profile.coinBalance();
    coinCount.textContent=String(balance);
    achievements.setAttribute("aria-label",`AURA: ${balance}. Достижения`);
    for(const label of document.querySelectorAll("text[data-coin-balance]"))label.textContent=String(balance);
    return balance;
  }
  function rewardCoins(amount){
    if(!amount)return;
    const balance=refreshCoins();
    if(window.BLUE_AURA)return;
    byId("coin-reward-amount").textContent="+"+amount;
    byId("coin-announcement").textContent=`Получено AURA: ${amount}. Баланс: ${balance}.`;
    coinReward.hidden=false;
    clearTimeout(rewardTimer);
    rewardMotion?.cancel();
    emblemMotion?.cancel();
    if(!reduced.matches){
      rewardMotion=coinReward.animate([
        {opacity:0,transform:"translate(1em,.28em) scale(.93)"},
        {opacity:1,transform:"none",offset:.18},
        {opacity:1,transform:"none",offset:.82},
        {opacity:0,transform:"translate(0,-.35em)"}
      ],{duration:2250,easing:"ease-out"});
      emblemMotion=rewardEmblem.animate([
        {transform:"scale(.6) rotateY(-100deg)",filter:"brightness(2)"},
        {transform:"scale(1.13) rotateY(12deg)",offset:.65},
        {transform:"none",filter:"brightness(1)"}
      ],{duration:600,easing:"ease-out"});
    }
    rewardTimer=setTimeout(()=>{coinReward.hidden=true;},2250);
  }
  function ending({title,note="",restart=false}){
    byId("ending-title").textContent=title;
    byId("ending-note").textContent=note;
    byId("ending-note").hidden=!note;
    retry.hidden=!restart;
    show("ending");
  }
  for(const button of modeButtons)button.addEventListener("click",()=>actions.choose(button.dataset.mode));
  play.addEventListener("click",actions.play);
  byId("exit-game").addEventListener("click",actions.exit);
  resume.addEventListener("click",actions.resume);
  retry.addEventListener("click",actions.retry);
  achievements.addEventListener("click",actions.achievements);
  for(const button of document.querySelectorAll(".go-home"))button.addEventListener("click",actions.home);
  byId("open-settings").addEventListener("click",actions.settings);
  for(const tab of settingsTabs)tab.button.addEventListener("click",()=>{
    sections.settings.dataset.tab=tab.name;
    for(const entry of settingsTabs){
      entry.button.setAttribute("aria-pressed",String(entry===tab));
      entry.panel.hidden=entry!==tab;
    }
  });
  for(const [name,inputId,outputId] of [["music","music-volume","music-value"],["effects","effects-volume","effects-value"]]){
    const input=byId(inputId);
    const output=byId(outputId);
    input.value=String(profile.settings()[name]);
    output.textContent=input.value+"%";
    input.addEventListener("input",()=>{
      const value=Number(input.value);
      output.textContent=value+"%";
      profile.update(name,value);
      actions.settingsChanged();
    });
  }
  for(const [name,inputId] of [["transitions","transitions-setting"],["refraction","refraction-setting"],["proclick","proclick-setting"]]){
    const input=byId(inputId);
    input.checked=profile.settings()[name];
    input.addEventListener("change",()=>{
      profile.update(name,input.checked);
      game.dataset.transitions=String(profile.settings().transitions);
      actions.settingsChanged();
    });
  }
  fullscreen.hidden=!document.fullscreenEnabled;
  const syncFullscreen=()=>{fullscreen.textContent=document.fullscreenElement?"Выйти из полного экрана":"Включить полный экран";};
  document.addEventListener("fullscreenchange",syncFullscreen);
  fullscreen.addEventListener("click",async()=>{
    fullscreenStatus.hidden=true;
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await game.requestFullscreen();
      syncFullscreen();
    }catch{
      fullscreenStatus.textContent="Полный экран недоступен. Попробуй клавишу F11.";
      fullscreenStatus.hidden=false;
    }
  });
  return {show,update,setMode,setLoadState,ending,rewardCoins,page:()=>page};
};
