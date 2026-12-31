'use strict';
function createPlayUI({onWake,onSuspend,onReplay,onSound,isReady}){
  const chapter=chapterByNumber.get(levelNumber);
  const el=id=>document.getElementById(id);
  const room=el('room'),finish=el('completion');
  saveChapter(levelNumber);
  document.body.classList.add('play-page');
  room.setAttribute('aria-label',chapter.title+'. Движение мышью, стрелками или WASD. Пробел — чернила, Shift — рывок.');
  document.querySelector('main').insertAdjacentHTML('beforeend',`
    <button id="pause" aria-label="Пауза" title="Пауза (Esc)"></button>
    <dialog id="chapter-panel" class="paper-dialog" aria-labelledby="panel-title">
      <small>Пауза · Коридор ${chapter.index+1} / 11</small><h2 id="panel-title">${chapter.title}</h2>
      <p id="panel-copy"></p><p id="panel-stats"></p>
      <p class="guide">${mobileView.matches?'Ведите пальцем по листу. Вторым пальцем коснитесь экрана для рывка или удерживайте, чтобы выпустить чернила.':'Двигайтесь мышью, стрелками или WASD. Удерживайте пробел или ЛКМ для сброса чернил. Shift или ПКМ — рывок.'}</p>
      <div class="paper-controls">
        <button id="panel-play" class="primary-action" autofocus>Продолжить</button>
        <button id="panel-replay">Заново</button>
        <a href="index.html" target="_top" class="secondary-action">Меню</a>
      </div>
    </dialog>`);
  const panel=el('chapter-panel'),soundButton=el('sound');
  el('panel-replay').after(soundButton);
  finish.classList.add('paper-dialog');
  if(levelNumber!==16)finish.querySelector('.completion-actions').insertAdjacentHTML('beforeend','<a href="index.html" target="_top">Меню</a>');
  let status='',inkLevel=0;
  const blocked=()=>!isReady()||panel.open||finish.open||document.hidden||Boolean(window.OttiskCinema?.active);
  const gesture=paperGesture(room,{
    blocked:()=>blocked()||flowTime!==null||solved,
    start:onSound,
    tap:()=>{surge=true;}
  });
  function pause(){
    if(blocked()||solved)return;
    onSuspend();
    el('panel-copy').textContent=impressions.hint||tutorial.message||chapter.instruction;
    el('panel-stats').textContent='Чернила '+inkLevel+'%'+(status?' · '+status:'');
    panel.showModal();
  }
  function resume(){
    panel.close();room.focus({preventScroll:true});onSound();onWake();
  }
  // Browsers can suppress click for a second/third contact while a player
  // is steering or pouring. Treat only that touch as a release-inside tap;
  // the existing click path still owns ordinary touch, mouse and keyboard.
  function bindSecondaryTap(button,available,activate){
    let press=null,suppressClick=false;
    const owns=e=>press===e.pointerId;
    button.addEventListener('pointerdown',e=>{
      suppressClick=false;
      if(e.pointerType!=='touch'||e.button!==0||press!==null||!available())return;
      const touch=gesture.read();
      if(e.isPrimary&&!touch.active&&!touch.pouring)return;
      press=e.pointerId;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointerup',e=>{
      if(!owns(e))return;
      press=null;suppressClick=true;
      e.preventDefault();
      if(available()&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))activate();
    });
    for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,e=>{
      if(owns(e)){press=null;suppressClick=true;}
    });
    button.onclick=e=>{
      // Some engines still dispatch click after a captured touch. Never
      // repeat it or activate after a cancelled/outside release. A new
      // pointerdown or a keyboard click remains a normal action.
      if(suppressClick&&e.detail!==0){suppressClick=false;return;}
      if(available())activate();
    };
    // Visibility, rotation and replay use the same input release as the sheet.
    return ()=>{if(press!==null){press=null;suppressClick=true;}};
  }
  const releasePause=bindSecondaryTap(el('pause'),()=>!blocked()&&!solved,pause);
  const releaseResume=bindSecondaryTap(el('panel-play'),()=>panel.open,resume);
  el('panel-replay').onclick=()=>{onReplay();resume();};
  panel.oncancel=e=>{e.preventDefault();resume();};
  return {
    blocked,canRender:()=>!document.hidden,pause,
    showStatus:value=>{status=value;},
    showInk:value=>{inkLevel=Math.round(value*100);},
    release:()=>{gesture.release();releasePause();releaseResume();},touch:gesture.read,
    complete:()=>saveChapter(levelNumber,true),
    cue:chapter.cue
  };
}
