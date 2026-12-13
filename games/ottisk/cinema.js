'use strict';

// Both chapters use the same video player. Only the current film is fetched.
window.OttiskCinema=(()=>{
  const dialog=document.createElement('dialog');
  dialog.id='cinema';
  dialog.innerHTML=`
    <video id="film" playsinline preload="none" disablepictureinpicture></video>
    <div class="film-controls">
      <button id="voice" aria-label="Звук">
        <svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>
          <path class="waves" d="M15.5 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>
          <path class="mute" d="m16 9 5 6m0-6-5 6"/></svg>
      </button>
      <button id="film-size" aria-label="На весь экран"><svg viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg></button>
      <button id="skip">Пропустить</button>
    </div>
    <button id="film-resume" aria-label="Продолжить" hidden><svg viewBox="0 0 24 24"><path d="M6 4v16l13-8z"/></svg></button>`;
  document.body.append(dialog);
  const el=id=>dialog.querySelector('#'+id);
  const film=el('film'),voice=el('voice'),expand=el('film-size'),resume=el('film-resume');
  let session=null,timer;
  function fullscreen(){
    if(!document.fullscreenElement&&document.fullscreenEnabled){
      document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
    }else if(!document.fullscreenEnabled&&dialog.open&&film.webkitEnterFullscreen){
      try{film.webkitEnterFullscreen();}catch{}
    }
  }
  function controls(){
    clearTimeout(timer);
    dialog.classList.remove('quiet');
    expand.hidden=!!document.fullscreenElement||!(document.fullscreenEnabled||film.webkitEnterFullscreen);
    resume.hidden=!film.paused;
    voice.setAttribute('aria-label',film.muted?'Включить звук':'Выключить звук');
    voice.setAttribute('aria-pressed',String(!film.muted));
    if(!film.paused)timer=setTimeout(()=>dialog.classList.add('quiet'),2200);
  }
  function finish(failed=false){
    if(!session)return;
    const {done,error}=session;
    session=null;
    clearTimeout(timer);
    film.pause();
    film.removeAttribute('src');
    film.load();
    dialog.close();
    if(failed)error();else done();
  }
  async function play(){
    const current=session;
    if(!current)return;
    current.resume=false;
    try{await film.play();}
    catch(e){
      if(current!==session||e.name==='AbortError')return;
      if(e.name==='NotSupportedError'){finish(true);return;}
      // Browsers may require a gesture for audio on the first visit.
      if(!film.muted){
        current.silentStart=true;
        film.muted=true;
        try{await film.play();}catch{ /* Keep the resume button available. */ }
      }
    }
    if(current===session)controls();
  }
  function show(name,done=()=>{},error=done){
    if(session)return;
    session={done,error};
    dialog.setAttribute('aria-label',name==='finale'?'Финал':'Пролог');
    film.muted=readPreference('muted','0')==='1';
    film.src='media/motion/'+name+'.mp4';
    dialog.showModal();
    play();
    controls();
  }
  dialog.oncancel=e=>{e.preventDefault();finish();};
  dialog.onpointermove=controls;
  dialog.onfocusin=controls;
  dialog.onkeydown=e=>{
    controls();
    if(e.code==='Space'&&!e.defaultPrevented&&!e.target?.closest?.('button')){
      e.preventDefault();
      if(!e.repeat)film.paused?play():film.pause();
    }
  };
  film.onpause=film.onplaying=()=>{if(session)controls();};
  film.onended=()=>finish();
  film.onerror=()=>{if(film.error)finish(true);};
  film.onclick=()=>{
    if(!session)return;
    if(session.silentStart){session.silentStart=false;film.muted=false;play();}
    else if(film.paused)play();
    else film.pause();
    fullscreen();
  };
  resume.onclick=()=>{play();fullscreen();};
  voice.onclick=()=>{session.silentStart=false;film.muted=!film.muted;controls();if(film.paused)play();};
  expand.onclick=fullscreen;
  el('skip').onclick=()=>finish();
  document.addEventListener('fullscreenchange',()=>{if(session)controls();});
  document.addEventListener('visibilitychange',()=>{
    if(!session)return;
    if(document.hidden&&!film.paused){
      session.resume=true;
      film.pause();
    }else if(!document.hidden&&session.resume)play();
  });
  return {show,fullscreen,get active(){return !!session;}};
})();
