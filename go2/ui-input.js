// Shared descriptions and UI guards. Game actions remain in the native controllers.
;(()=>{
  const desktop=Object.freeze([
    ['Движение','W A S D · стрелки'],['Бег','Shift'],['Прыжок','Пробел'],['Перекат','Q'],
    ['Действие · поднять / использовать / нести','E'],['Тихий шаг','V'],['Атака','ЛКМ · J'],['Граната','G · средняя кнопка мыши'],
    ['Оружие','Tab (на игровом поле) · 1–8 · колесо'],['Гранаты','B'],['Перезарядка','X'],
    ['Орлиное зрение','F'],['Шприц','H'],['Живчик','Z'],['Рюкзак','R · I'],['Карта','M'],
    ['Камера','C'],['Графика','P'],['Фоторежим','O'],['Пауза','Esc']
  ]);
  const touch=Object.freeze([
    ['Движение','Левый стик'],['Бег','Удерживай справа либо кнопку бега'],['Прыжок','Свайп вверх справа либо кнопка'],
    ['Перекат','Свайп вниз справа либо кнопка'],['Атака','Нажми или удерживай лапу'],['Оружие','Кнопка оружия · удерживай и веди к нужному значку'],
    ['Граната','Нажми гранату · удерживай для выбора'],['Действие','Контекстная кнопка у предмета / пленника / тела'],['Тихий шаг','Значок скрытности'],
    ['Орлиное зрение','Значок глаза'],['Шприц','Значок шприца'],['Рюкзак','Нажми на портрет'],['Карта','Значок карты'],['Отдаление','Щипок либо ползунок']
  ]);
  const interactive='button,a[href],input,select,textarea,summary,[contenteditable=true],[role=button]';
  function uiTarget(e){return !!e?.target?.closest?.(interactive)}
  function nativeKey(e){return uiTarget(e)&&['Tab','Enter',' ','Space','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(e.key==='Unidentified'?e.code:e.key)|| e?.code==='Tab'}
  function modal(){return document.querySelector('dialog[open]')}
  // Reattach focus after an inventory draw that replaces its buttons. Never
  // pull touch focus; if a consumed item vanished use its action/close button.
  function focusKey(root){const a=document.activeElement;if(!a||!root.contains(a)||!a.matches(':focus-visible'))return null;return {id:a.dataset.id,wear:a.dataset.wear,use:a.classList.contains('use'),pattern:a.getAttribute('aria-label'),model:a.tagName==='CANVAS'}}
  function restore(root,key){if(!key)return;const buttons=[...root.querySelectorAll('button:not(:disabled),canvas[tabindex]')];let el=key.use?buttons.find(b=>b.classList.contains('use')):key.wear?buttons.find(b=>b.dataset.wear===key.wear):key.model?buttons.find(b=>b.tagName==='CANVAS'):key.id?buttons.find(b=>b.dataset.id===key.id):buttons.find(b=>b.getAttribute('aria-label')===key.pattern);(el||root.querySelector('.use:not(:disabled)')||buttons[0]||root.closest('dialog')?.querySelector('#shutBook'))?.focus({preventScroll:true})}
  function campView(s){
    const cleared=!!s.cleared||s.stage==='cleared',abandoned=!cleared&&s.stage==='abandoned';
    const alarm=!cleared&&!abandoned&&s.stage==='alarm'&&!!s.alarm;
    return {stage:cleared?'cleared':abandoned?'abandoned':alarm?'alarm':s.stage,
      title:s.name+(cleared?' · ОСВОБОЖДЁН':abandoned?' · ПОКИНУТ':alarm?' · ТРЕВОГА':''),
      info:[`Сахуры ${s.guardsRemaining}`,`Постройки ${s.buildingsRemaining}/${s.buildingsTotal}`,`Пленные ${s.prisonersFreed}/${s.prisonersTotal}`,alarm&&s.reinforcements?'Подкрепление!':'',alarm&&s.airRaid?'Воздушная атака!':''].filter(Boolean).join(' · '),
      goal:cleared?'Лагерь разрушен навсегда':abandoned?'Вернитесь и завершите освобождение':'Устраните охрану, разрушьте лагерь, освободите пленных'};
  }
  function startupStatus(){
    const note=document.createElement('aside');note.id='saveHealthNotice';note.setAttribute('role','status');note.hidden=true;document.body.append(note);
    function update(){const s=globalThis.Go2Storage?.status;if(!s||s.state==='ok'||s.state==='loading'||s.state==='saving'||s.state==='exchanging'){note.hidden=true;return}note.textContent=s.message||'Сохранение временно недоступно. Проверьте настройки → сохранения.';note.hidden=false;note.dataset.state=s.state}
    addEventListener('go2storagehealth',update);addEventListener('go2storagechange',update);update()
    const camp=document.createElement('aside');camp.id='campStatus';camp.setAttribute('role','status');camp.hidden=true;document.body.append(camp);
    const title=document.createElement('b'),info=document.createElement('span'),goal=document.createElement('small');camp.append(title,info,goal);
    addEventListener('go2:campstatus',e=>{const s=e.detail;if(!s){camp.hidden=true;return}const view=campView(s);camp.hidden=false;camp.dataset.stage=view.stage;title.textContent=view.title;info.textContent=view.info;goal.textContent=view.goal})
  }
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startupStatus,{once:true});else startupStatus()
  }
  globalThis.Go2UI=Object.freeze({desktop,touch,uiTarget,nativeKey,modal,focusKey,restore,campView});
})()
