"use strict";

window.createIrbisShell = (profile,actions) => {
  const byId=id=>document.getElementById(id);
  const game=byId("game");
  const sections={home:byId("launcher"),levels:byId("levels"),settings:byId("settings"),game:byId("viewport"),ending:byId("ending")};
  const modeButtons=byId("game-mode").querySelectorAll("button");
  const modeArtwork=new Map();
  for(const image of sections.home.querySelectorAll("img[data-mode-art][data-src]")){
    modeArtwork.set(image.dataset.modeArt,image);
    image.addEventListener("error",()=>image.removeAttribute("src"));
  }
  const play=byId("play");
  const resume=byId("continue");
  const fullscreen=byId("fullscreen");
  const fullscreenStatus=byId("fullscreen-status");
  const retry=byId("retry-hard");
  const grid=byId("level-grid");
  const settingsTabs=["sound","display"].map(name=>({
    name, button:byId("settings-"+name+"-tab"), panel:byId("settings-"+name)
  }));
  const gridButtons=[];
  let mode="base";
  let page="home";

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
    const image=modeArtwork.get(next);
    if(image && !image.hasAttribute("src"))image.src=image.dataset.src;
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
    return balance;
  }
  function rewardCoins(amount){if(amount)refreshCoins();}
  function ending({title,note="",restart=false}){
    byId("ending-title").textContent=title;
    byId("ending-note").textContent=note;
    byId("ending-note").hidden=!note;
    retry.hidden=!restart;
    show("ending");
  }
  for(const button of modeButtons)button.addEventListener("click",()=>actions.choose(button.dataset.mode));
  play.addEventListener("click",actions.play);
  byId("leave-board").addEventListener("click",actions.home);
  byId("exit-game").addEventListener("click",actions.exit);
  byId("exit-ending").addEventListener("click",actions.exit);
  resume.addEventListener("click",actions.resume);
  byId("achievements").hidden=!window.BLUE_PLATFORM_ACCOUNT;
  byId("achievements").addEventListener("click",actions.achievements);
  retry.addEventListener("click",actions.retry);
  for(const button of document.querySelectorAll(".go-home"))button.addEventListener("click",actions.home);
  byId("open-settings").addEventListener("click",actions.settings);
  for(const tab of settingsTabs)tab.button.addEventListener("click",()=>{
    sections.settings.dataset.tab=tab.name;
    for(const entry of settingsTabs){
      entry.button.setAttribute("aria-pressed",String(entry===tab));
      entry.panel.hidden=entry!==tab;
    }
  });
  const volumes=[["music","music-volume","music-value"],["effects","effects-volume","effects-value"]]
    .map(([name,input,output])=>({name,input:byId(input),output:byId(output)}));
  const switches=[["transitions","transitions-setting"],["refraction","refraction-setting"],["proclick","proclick-setting"]]
    .map(([name,input])=>({name,input:byId(input)}));
  function syncSettings(){
    const settings=profile.settings();
    for(const {name,input,output} of volumes){
      input.value=String(settings[name]);
      output.textContent=input.value+"%";
    }
    for(const {name,input} of switches)input.checked=settings[name];
    game.dataset.transitions=String(settings.transitions);
  }
  syncSettings();
  for(const {name,input} of volumes)input.addEventListener("input",()=>{
    profile.update(name,Number(input.value));
    syncSettings();
    actions.settingsChanged();
  });
  for(const {name,input} of switches)input.addEventListener("change",()=>{
    profile.update(name,input.checked);
    syncSettings();
    actions.settingsChanged();
  });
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
  return {show,update,setMode,setLoadState,ending,rewardCoins,syncSettings,page:()=>page};
};
