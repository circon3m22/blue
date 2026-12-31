// Narrative journal: persistent, structured clues and objectives. Never drives
// game progression; the native campaign remains authoritative.
;(()=>{
  const key='go2.storyjournal.1',TYPES=new Set(['clue','radio','event','task']);
  const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
  function currentNames(e){
    const rename=s=>clean(s,2400).replace(/Рыжик/g,'Катрол')
    const title=rename(e.title),text=rename(e.text)
    if(title===e.title&&text===e.text)return e
    return {...e,title,text,id:e.type==='radio'?idOf(title,text):e.id}
  }
  function read(){try{const p=JSON.parse(localStorage.getItem(key));if(p?.version===1&&Array.isArray(p.entries))return p.entries.filter(e=>clean(e.id,180)&&TYPES.has(e.type)&&clean(e.text,2400)).map(currentNames)}catch{}return []}
  let entries=read(),dialog,focus,category='task';
  function persist(){try{localStorage.setItem(key,JSON.stringify({version:1,entries}))}catch{}if(dialog?.open)render()}
  function idOf(name,text){let h=2166136261;for(const c of name+'\n'+text){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0}return 'radio:'+h.toString(36)}
  function record(data){const id=clean(data?.id,180),title=clean(data?.title,120),text=clean(data?.text,2400),type=TYPES.has(data?.type)?data.type:'clue';if(!id||!title||!text)return false;
    if(entries.some(e=>e.id===id))return false;
    const e={id,title,text,type,at:Date.now(),done:false};entries.push(e);
    // Keep major story facts and objectives indefinitely. Only older radio
    // chatter is evicted, and the most recent 100 messages remain available.
    const radio=entries.filter(e=>e.type==='radio');if(radio.length>100)entries=entries.filter(e=>e!==radio[0]);persist();return true;
  }
  function task(data){const id=clean(data?.id,180),title=clean(data?.title,120),text=clean(data?.text,2400);if(!id||!title||!text)return false;const prior=entries.find(e=>e.id===id);
    if(prior){if(prior.done||prior.title===title&&prior.text===text)return false;Object.assign(prior,{title,text,at:Date.now()});persist();return true}
    return record({...data,id,title,text,type:'task'});
  }
  function complete(id){const e=entries.find(e=>e.id===id&&e.type==='task');if(!e||e.done)return false;e.done=true;persist();return true}
  function recordRadio(name,text){if(!clean(name,120)||!clean(text,2400))return false;return record({id:idOf(name,text),title:name,text,type:'radio'})}
  const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a};
  function render(){if(!dialog?.open)return;const list=dialog.querySelector('.journalEntries'),old=list.scrollTop;
    for(const tab of dialog.querySelectorAll('[data-journal-tab]'))tab.setAttribute('aria-pressed',String(tab.dataset.journalTab===category));
    const data=entries.filter(e=>category==='task'?e.type==='task':category==='clue'?e.type==='clue'||e.type==='event':e.type==='radio').sort((a,b)=>category==='task'?(Number(a.done)-Number(b.done)||b.at-a.at):b.at-a.at);list.replaceChildren();
    if(!data.length)list.append(el('p',category==='task'?'Цели появятся по ходу приключения.':category==='clue'?'Найденные улики и важные события будут собраны здесь.':'Сообщения по рации появятся здесь.','journalEmpty'));
    for(const e of data){const a=el('article','',e.done?'done':'');a.append(el('h3',e.title),el('p',e.text));if(e.type==='task')a.append(el('small',e.done?'✓ Выполнено':'Текущая цель'));if(e.type==='radio'){const button=el('button','Повторить реплику');button.onclick=()=>{globalThis.FieldRadio?.show(e.title,e.text,Math.max(4,Math.min(16,e.text.length*.065)));const live=dialog.querySelector('.journalVoice');live.textContent=e.title+' · '+e.text};a.append(button)}list.append(a)}
    list.scrollTop=Math.min(old,list.scrollHeight);dialog.querySelector('output').textContent=entries.filter(e=>e.type==='task'&&!e.done).length+' активных целей';
  }
  function open(){if(dialog?.open||document.querySelector('dialog[open]'))return false;focus=document.activeElement;
    dialog=el('dialog');dialog.id='storyJournal';dialog.setAttribute('aria-labelledby','storyJournalHeading');const heading=el('header');const name=el('h2','ДНЕВНИК');name.id='storyJournalHeading';const close=el('button','×');close.setAttribute('aria-label','Закрыть дневник');close.onclick=()=>dialog.close();heading.append(name,el('output'),close);
    const nav=el('nav');nav.setAttribute('aria-label','Разделы дневника');for(const [id,title] of [['task','Цели'],['clue','Улики'],['radio','Рация']]){const b=el('button',title);b.dataset.journalTab=id;b.onclick=()=>{category=id;render()};nav.append(b)}
    const list=el('section','','journalEntries');list.setAttribute('aria-label','Записи дневника');const voice=el('span','','journalVoice');voice.setAttribute('role','status');dialog.append(heading,nav,list,voice);document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();dialog=null;focus?.focus?.({preventScroll:true})},{once:true});dialog.showModal();render();dialog.querySelector('[data-journal-tab="'+category+'"]').focus({preventScroll:true});return true;
  }
  // KordaTitle restores a manual slot after this module has already loaded.
  // Rehydrate exactly once after the storage transaction commits, not on each
  // ordinary SaveHealth event (which can arrive while a journal write runs).
  function reload(){entries=read();render()}
  globalThis.StoryJournal=Object.freeze({record,task,complete,recordRadio,open,reload,get entries(){return entries.map(e=>({...e}))}})
})()
