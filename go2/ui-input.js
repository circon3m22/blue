// Shared descriptions and UI guards. Game actions remain in the native controllers.
;(()=>{
  const desktop=Object.freeze([
    ['Движение','W A S D · стрелки'],['Бег','Shift'],['Прыжок','Пробел'],['Перекат','Q'],
    ['Действие · поднять / использовать / нести','E'],['Тихий шаг','Ctrl (удерживать)'],['Атака','ЛКМ · J'],['Граната','G · средняя кнопка мыши'],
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
  // Place only the raid-time top notices. Landing, regular exploration,
  // action buttons and all existing header controls keep their native layout.
  // Rectangles are measured after wrapping and user UI scaling, not guessed
  // from a viewport breakpoint or from the number of bonus hearts.
  function clearTop(box,obstacles,gap=4){
    let top=box.top;
    for(const r of [...obstacles].sort((a,b)=>a.top-b.top)){
      if(box.left>=r.right+gap||box.right<=r.left-gap||top>=r.bottom+gap||top+box.height<=r.top-gap)continue;
      top=r.bottom+gap;
    }
    return Math.ceil(top);
  }
  function raidPosition(box,obstacles,viewport,gap=4,height=Infinity){
    const width=box.right-box.left,clamp=x=>Math.max(4,Math.min(viewport-width-4,x));
    // Native centered position first; a little lateral movement can clear
    // a long contextual button without dropping the card into gameplay.
    const candidates=[box.left,...obstacles.flatMap(r=>[r.left-gap-width,r.right+gap])];
    let best=null,score=Infinity,fallback=null,fallbackScore=Infinity;
    for(const x of candidates){
      const left=clamp(x),right=left+width,drift=Math.abs(left-box.left)*.48;
      const blockers=obstacles.filter(r=>left<r.right+gap&&right>r.left-gap).sort((a,b)=>a.top-b.top);
      let top=box.top;
      // Most screens have a full-height slot. On an extremely short
      // viewport with multiple critical warnings, bound and scroll the
      // SAME card rather than move it beyond the screen or over an action.
      const offer=end=>{
        const room=Math.floor(Math.min(end,height-gap)-top);
        if(room<2)return;
        const cost=top+drift;
        if(room>=box.height){if(cost<score){score=cost;best={left,top:Math.ceil(top)}}}
        else {
          const compactCost=(box.height-room)*4+cost;
          if(compactCost<fallbackScore){fallbackScore=compactCost;fallback={left,top:Math.ceil(top),maxHeight:room-1}}
        }
      };
      for(const r of blockers){
        if(r.bottom+gap<=top)continue;
        offer(r.top-gap);top=Math.max(top,r.bottom+gap);
      }
      offer(height-gap);
    }
    return best||fallback||{left:clamp(box.left),top:Math.max(0,Math.min(box.top,height-box.height)),maxHeight:Math.max(1,height-gap)};
  }
  function raidLayout(camp){
    const selectors=['#southVitals','#southHeaderActions','#shieldCount','#ammo','#fieldTools',
      '#saveHealthNotice','#goatPostModeStatus','#rescue > button.gold','#southPad','#southTouchActions'];
    const observed=new Set();
    function rect(el){
      if(!el)return null;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height||getComputedStyle(el).visibility!=='visible')return null;
      return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height};
    }
    let frame=0;
    function layout(){
      frame=0;
      // Always start from the original CSS anchor, even when an alert ends
      // or a device rotates. Existing status controls never move.
      camp.style.removeProperty('top');camp.style.removeProperty('left');camp.style.removeProperty('max-height');camp.classList.remove('raidScroll');
      const box=rect(camp);if(camp.hidden||!box)return;
      const nodes=selectors.map(s=>document.querySelector(s)),obstacles=nodes.map(rect).filter(Boolean);
      [camp,...nodes].filter(Boolean).forEach(el=>{
        if(watcher&&!observed.has(el)){observed.add(el);watcher.observe(el)}
      });
      const placed=raidPosition(box,obstacles,innerWidth,4,innerHeight);
      if(placed.top>box.top)camp.style.top=placed.top+'px';
      if(Math.abs(placed.left-box.left)>.5)camp.style.left=(placed.left+(box.right-box.left)/2)+'px';
      if(placed.maxHeight){camp.style.maxHeight=placed.maxHeight+'px';camp.classList.add('raidScroll')}
    }
    function schedule(){
      if(!frame&&(!camp.hidden||camp.style.top||camp.style.left))frame=requestAnimationFrame(layout);
    }
    // Text wrapping, hearts, UI scale and tool changes reflow on demand.
    const watcher=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    watcher?.observe(camp);
    addEventListener('resize',schedule);addEventListener('go2orientation',schedule);
    return schedule;
  }
  function raidMission(camp,row,text,hint){
    const rescue=document.getElementById('rescue'),notice=rescue?.querySelector('.panel');
    if(!notice)return ()=>{};
    const label=notice.querySelector('span');
    const sync=()=>{
      const active=!camp.hidden&&!rescue.hidden&&!notice.hidden;
      const original=notice.querySelector('#rescueHint');
      let message=active?label.textContent.trim():'';
      // A callout can repeat the name of the current camp. Keep the actual
      // instruction or mission progress without printing the name twice.
      const title=camp.querySelector('b').textContent.split(' · ')[0]+' · ';
      if(message.startsWith(title))message=message.slice(title.length);
      const duplicate=[...camp.querySelectorAll(':scope > b,:scope > span,:scope > small')].some(el=>el.textContent===message);
      if(duplicate)message='';
      const goal=camp.querySelector(':scope > small');
      // When the yard is cleared, the actual quest callout already gives
      // the two outstanding objectives. Do not spend another line on them.
      const redundantGoal=camp.dataset.stage==='alarm'&&message.startsWith('Двор свободен.')&&
        message.includes('Освободи пленников и уничтожь постройки');
      if(goal.hidden!==redundantGoal)goal.hidden=redundantGoal;
      if(text.textContent!==message)text.textContent=message;
      const hidden=!message,hintHidden=!active||!original||original.hidden,disabled=!!original?.disabled;
      if(text.hidden!==hidden)text.hidden=hidden;
      if(hint.hidden!==hintHidden)hint.hidden=hintHidden;
      if(hint.disabled!==disabled)hint.disabled=disabled;
      if(row.hidden!==(hidden&&hintHidden))row.hidden=hidden&&hintHidden;
    };
    hint.onclick=()=>notice.querySelector('#rescueHint:not([hidden]):not(:disabled)')?.click();
    let watching=false;
    const observer=new MutationObserver(sync);
    return ()=>{
      if(camp.hidden&&watching){observer.disconnect();watching=false}
      else if(!camp.hidden&&!watching){
        observer.observe(notice,{attributes:true,attributeFilter:['hidden','disabled'],childList:true,subtree:true,characterData:true});
        observer.observe(rescue,{attributes:true,attributeFilter:['hidden']});
        watching=true;
      }
      sync();
    };
  }
  function startupStatus(){
    const note=document.createElement('aside');note.id='saveHealthNotice';note.setAttribute('role','status');note.hidden=true;document.body.append(note);
    function update(){const s=globalThis.Go2Storage?.status;if(!s||s.state==='ok'||s.state==='loading'||s.state==='saving'||s.state==='exchanging'){note.hidden=true;return}note.textContent=s.message||'Сохранение временно недоступно. Проверьте настройки → сохранения.';note.hidden=false;note.dataset.state=s.state}
    addEventListener('go2storagehealth',update);addEventListener('go2storagechange',update);update()
    const camp=document.createElement('aside');camp.id='campStatus';camp.setAttribute('role','status');camp.hidden=true;document.body.append(camp);
    const title=document.createElement('b'),info=document.createElement('span'),goal=document.createElement('small');
    const mission=document.createElement('div'),objective=document.createElement('span'),hint=document.createElement('button');
    mission.className='campMission';mission.hidden=true;hint.type='button';hint.hidden=true;hint.textContent='Подсказка';
    mission.append(objective,hint);camp.append(title,info,goal,mission);
    const reposition=raidLayout(camp),syncMission=raidMission(camp,mission,objective,hint);
    addEventListener('go2:campstatus',e=>{
      const s=e.detail;
      if(!s){camp.hidden=true;syncMission();reposition();return}
      const view=campView(s);camp.hidden=false;camp.dataset.stage=view.stage;
      title.textContent=view.title;info.textContent=view.info;goal.textContent=view.goal;
      syncMission();reposition();
    })
  }
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startupStatus,{once:true});else startupStatus()
  }
  globalThis.Go2UI=Object.freeze({desktop,touch,uiTarget,nativeKey,modal,focusKey,restore,campView,clearTop,raidPosition});
})()
