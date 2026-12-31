/* GO2-only save journal. One atomic envelope per origin, separate campaign
   and sandbox branches; ordinary preference and other BLUE keys stay native.
   Web Locks holds exclusive ownership for the persistent shell. Browsers
   without Web Locks use a short renewable lease and compare-before-write. */
(function(root){
  'use strict';
  const FORMAT='KNOPIK-GO2-SAVE', VERSION=2, KEY='go2.save.store.v2', BACKUP='go2.save.backup.v2', LEASE='go2.save.writer.v2';
  const KEYS=new Set(['go2.armory.1','go2.rescue.1','go2.delivery.2','go2.journal.1','go2.keep.1','go2.started',
    'go2.save.auto','go2.save.manual','go2.save.previous','go2.campaign.1','go2.winter.1','go2.winter.date','go2.fieldbook.1','go2.storyjournal.1',
    'go2.outposts.2','go2.world-events.1','go2.destruction.1']);
  const QUARANTINE='go2.save.damaged.v2';
  const MODES=['campaign','replay','creative'], MAX_TEXT=4*1024*1024, TTL=30000;
  const stages=new Set(['intro:approach','intro:reveal','intro:drift','intro:gorge','intro:avalanche','intro:whiteout','intro:shelter','intro:arrival',
    'chapter:journal','chapter:wind','chapter:record','chapter:sleep','chapter:sleeping','chapter:waking','chapter:clean','chapter:equip',
    'chapter:approach','chapter:descent','chapter:river','chapter:crossing','chapter:crossed','voyage']);
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)!==null;
  const finite=v=>typeof v==='number'&&Number.isFinite(v);
  const int=v=>Number.isSafeInteger(v)&&v>=0;
  const safeObj=v=>plain(v)&&!Object.keys(v).some(k=>k==='__proto__'||k==='constructor'||k==='prototype');
  const parse=text=>{try{return JSON.parse(text)}catch{return null}};
  const copy=v=>JSON.parse(JSON.stringify(v));
  const slotKey=k=>k.startsWith('go2.save.');
  const boundedText=v=>typeof v==='string'&&v.length<=MAX_TEXT;
  function objectFields(v,fields){return safeObj(v)&&fields.every(k=>v[k]==null||safeObj(v[k]));}
  function arsenal(v){
    if(v==null)return true;
    if(!objectFields(v,['bag','wear','hp','opened']))return false;
    if(v.bag!=null&&Object.values(v.bag).some(x=>!int(x)))return false;
    if(v.hp!=null&&Object.values(v.hp).some(x=>!int(x)))return false;
    if(v.clips!=null&&(!Array.isArray(v.clips)||v.clips.length>32||v.clips.some(x=>!int(x))))return false;
    if(v.weapon!=null&&(!int(v.weapon)||v.weapon>=32))return false;
    if(v.thermalHearts!=null&&(!int(v.thermalHearts)||v.thermalHearts>6))return false;
    return true;
  }
  function keepData(v){return safeObj(v)&&['seen','dead','used','opened','loot','flags'].every(k=>!Object.hasOwn(v,k)||safeObj(v[k]))&&['eyrie','ending'].every(k=>v[k]==null||safeObj(v[k]));}
  function journalData(v){return safeObj(v)&&(v.tiles==null||Array.isArray(v.tiles)&&v.tiles.every(int))&&(v.loot==null||safeObj(v.loot));}
  function deliveryData(v){return safeObj(v)&&(v.outposts==null||Array.isArray(v.outposts)&&v.outposts.every(x=>safeObj(x)&&(x.x==null||finite(x.x))&&(x.z==null||finite(x.z))))&&['dead','med','opened','next'].every(k=>v[k]==null||int(v[k]));}
  function stateEntry(i,x){
    if(x===null)return true;
    if(!boundedText(x))return false;
    if(i===0)return /^(?:[0-9]|1[0-5])$/.test(x);
    const v=parse(x);return x==='null'||(i===1?deliveryData(v):journalData(v));
  }
  function validateSlot(v){
    if(!safeObj(v)||!arsenal(v.arsenal)||v.date!=null&&(!finite(v.date)||v.date<0||v.date>8.64e15)||v.place!=null&&(!boundedText(v.place)||v.place.length>256))return false;
    if(v.winter!=null)return typeof v.winter==='string'&&stages.has(v.winter);
    if(!Array.isArray(v.p)||v.p.length!==3||!v.p.every(x=>finite(x)&&Math.abs(x)<=100000)||
       !Array.isArray(v.state)||v.state.length!==3||!v.state.every((x,i)=>stateEntry(i,x)))return false;
    if(v.yaw!=null&&!finite(v.yaw))return false;
    if(v.kit!=null&&(!safeObj(v.kit)||!finite(v.kit.hp)||v.kit.hp<=0||v.kit.hp>100||
      v.kit.reload!=null&&!finite(v.kit.reload)||v.kit.slot!=null&&(!int(v.kit.slot)||v.kit.slot>=32)))return false;
    if(v.keepData!=null&&!keepData(v.keepData))return false;
    if(v.keepRoom!=null&&(typeof v.keepRoom!=='string'||v.keepRoom.length>100))return false;
    if(v.storyJournal!=null&&(!boundedText(v.storyJournal)||!safeObj(parse(v.storyJournal))))return false;
    return true;
  }
  function validateValue(k,v){
    if(!KEYS.has(k)||!boundedText(v))return false;
    if(slotKey(k))return validateSlot(parse(v));
    if(k==='go2.campaign.1')return v==='winter'||v==='island';
    if(k==='go2.winter.1')return stages.has(v);
    if(k==='go2.winter.date')return /^(?:0|[1-9]\d{0,15})$/.test(v)&&Number(v)<=8.64e15;
    if(k==='go2.rescue.1')return stateEntry(0,v);
    if(k==='go2.started')return v==='1'||v==='0';
    const data=parse(v);if(!safeObj(data))return false;
    if(k==='go2.armory.1')return arsenal(data);
    if(k==='go2.keep.1')return keepData(data);
    if(k==='go2.delivery.2')return deliveryData(data);
    if(k==='go2.fieldbook.1')return (data.ids==null||Array.isArray(data.ids)&&data.ids.every(x=>typeof x==='string'))&&(data.places==null||safeObj(data.places));
    if(k==='go2.journal.1')return journalData(data);
    return true;
  }
  function cleanValues(input,strict=false){
    if(!safeObj(input))return null;
    const values={},invalid=[];
    for(const [k,v] of Object.entries(input)){
      if(validateValue(k,v))values[k]=v;
      else invalid.push(k);
    }
    return strict&&invalid.length?null:{values,invalid};
  }
  function blank(values={}){return {format:FORMAT,version:VERSION,revision:0,mode:'campaign',branches:{campaign:values},savedAt:0,writer:''};}
  function decode(text,strict=false){
    if(!boundedText(text))return null;
    const data=parse(text);if(!safeObj(data)||data.format!==FORMAT||data.version!==VERSION||!int(data.revision)||!MODES.includes(data.mode)||!safeObj(data.branches))return null;
    const branches={},invalid=[];
    for(const [mode,branch] of Object.entries(data.branches)){
      if(!MODES.includes(mode)){if(strict)return null;continue;}
      const clean=cleanValues(branch,strict);if(!clean)return null;
      branches[mode]=clean.values;invalid.push(...clean.invalid.map(k=>mode+':'+k));
    }
    if(!branches.campaign||!branches[data.mode])return null;
    return {envelope:{...blank(),revision:data.revision,mode:data.mode,branches,savedAt:finite(data.savedAt)?data.savedAt:0,writer:typeof data.writer==='string'?data.writer:''},invalid};
  }
  const error=(message,name='InvalidStateError')=>Object.assign(new Error(message),{name});
  function makeCore(raw,opts={}){
    const now=opts.now||Date.now,id=opts.owner||('go2-'+Math.random().toString(36).slice(2)+'-'+now()),subscribers=new Set();
    let sourceToken=null,legacy={},recovered='',storageError=null;
    function readRaw(k){return raw.getItem(k);}
    try{sourceToken=readRaw(KEY);for(const k of KEYS){const v=readRaw(k);if(v!==null)legacy[k]=v;}}catch(e){storageError=e;}
    let decoded=decode(sourceToken),original=decoded;
    if(!decoded||decoded.invalid.length){let fallback=null;try{fallback=decode(readRaw(BACKUP),true)}catch{}
      if(!decoded&&fallback){decoded=fallback;recovered='Восстановлена резервная копия сохранения.';}
      else if(decoded?.invalid.length){
        for(const entry of decoded.invalid){const [mode,key]=entry.split(':');const value=fallback?.envelope.branches[mode]?.[key];if(value!=null)decoded.envelope.branches[mode][key]=value;}
        recovered='Повреждённые записи восстановлены из доступной копии либо пропущены; исходные данные не удалены.';
      }
    }
    const cleanLegacy=cleanValues(legacy)||{values:{},invalid:[]};
    if(!decoded&&sourceToken!==null)recovered='Основное сохранение повреждено. Используется доступная прежняя копия.';
    else if(!decoded&&cleanLegacy.invalid.length)recovered='Повреждённые старые записи пропущены. Исходные данные не удалены.';
    let committed=decoded?decoded.envelope:blank(cleanLegacy.values),draft=copy(committed),dirty=!original||!!decoded?.invalid.length||decoded!==original;
    let epoch=0,depth=0,writer=false,releaseLock=null,alive=true,loading=!!opts.locks&&!storageError,blocked=false;
    let status={state:storageError?'error':loading?'loading':'readonly',canWrite:false,revision:committed.revision,message:storageError?'Хранилище недоступно. Прогресс только в памяти; можно экспортировать копию.':loading?'Подключаем сохранения…':'Открываем сохранение…'};
    function notice(state,message){status={state,canWrite:state==='ok',revision:committed.revision,message};for(const fn of subscribers)try{fn({...status})}catch{};}
    function lease(){const v=parse(readRaw(LEASE));return v&&typeof v.owner==='string'&&finite(v.until)?v:null;}
    function claim(force=false){
      const previous=lease();if(!force&&previous&&previous.owner!==id&&previous.until>now())return false;
      raw.setItem(LEASE,JSON.stringify({owner:id,until:now()+TTL}));return lease()?.owner===id;
    }
    function owns(){const l=lease();return writer&&!!l&&l.owner===id&&(opts.locks||l.until>now());}
    function conflict(){writer=false;blocked=true;notice('readonly','Игра открыта в другой вкладке. Здесь изменения только в памяти. Закройте другую вкладку и перезагрузите игру либо экспортируйте копию.');}
    function writeFailure(e){notice('error',e?.name==='QuotaExceededError'?'Не хватает места для сохранения. Освободите место, повторите запись или экспортируйте копию.':'Не удалось сохранить прогресс. Изменения только в памяти; повторите запись или экспортируйте копию.');}
    function verify(){if(!owns()||readRaw(KEY)!==sourceToken){conflict();throw error('Сохранение изменено в другой вкладке.');}}
    function persist(){
      if(!dirty)return true;
      if(!writer){if(!loading&&!blocked)writeFailure();throw error('Сохранение пока недоступно.');}
      try{
        verify();
        const next={...copy(draft),revision:Math.max(committed.revision,original?.envelope.revision||0)+1,savedAt:now(),writer:id};
        const encoded=JSON.stringify(next);if(encoded.length>MAX_TEXT)throw error('Сохранение превышает допустимый размер.','QuotaExceededError');
        // Best effort backup of the last verified envelope. The main commit is
        // a single setItem; quota failure never deletes or truncates its old value.
        try{if(sourceToken&&decode(sourceToken,true))raw.setItem(BACKUP,sourceToken);
          else if(decoded&&decode(JSON.stringify(committed),true))raw.setItem(BACKUP,JSON.stringify(committed));
          if(sourceToken&&!decode(sourceToken,true)&&readRaw(QUARANTINE)===null)raw.setItem(QUARANTINE,sourceToken);}catch{}
        verify();raw.setItem(KEY,encoded);
        if(readRaw(KEY)!==encoded){conflict();throw error('Сохранение изменилось при записи.');}
        sourceToken=encoded;committed=next;draft=copy(next);dirty=false;original={envelope:next};decoded=original;
        notice('ok',recovered||'Прогресс сохранён.');recovered='';return true;
      }catch(e){if(!blocked)writeFailure(e);throw e;}
    }
    function begin(force=false){
      if(!alive)return;
      try{
        if(!claim(force)){conflict();return;}
        writer=true;loading=false;
        // Verify the exact version read before a pending write became eligible.
        if(readRaw(KEY)!==sourceToken){conflict();return;}
        if(dirty)try{persist()}catch{}else notice('ok',recovered||'Сохранение готово.');
      }catch(e){writer=false;loading=false;writeFailure(e);}
    }
    function heartbeat(){
      if(!alive||!writer)return;
      try{if(!owns()){conflict();return;}raw.setItem(LEASE,JSON.stringify({owner:id,until:now()+TTL}));if(lease()?.owner!==id)conflict();}catch(e){writeFailure(e);}
    }
    function close(){
      alive=false;
      try{if(lease()?.owner===id)raw.removeItem(LEASE);}catch{}
      writer=false;releaseLock?.();releaseLock=null;
    }
    if(storageError)writeFailure(storageError);
    else if(opts.locks){
      // Do not write progression until the asynchronous lock is granted.
      // Synchronous script initialisation may build a volatile draft first.
      try{opts.locks.request('go2-save-writer-v2',{mode:'exclusive',ifAvailable:true},lock=>{
        loading=false;
        if(!lock){conflict();return;}
        if(!alive)return;
        begin(true);
        return new Promise(resolve=>{releaseLock=resolve;});
      }).catch(e=>{loading=false;writeFailure(e);});}catch(e){loading=false;writeFailure(e);}
    }else begin();
    function branch(mode){return draft.branches[mode]||{};}
    function get(mode,k){return branch(mode)[k]??null;}
    function ensureEpoch(token){if(token!==epoch)throw error('Состояние изменено. Перезагрузите игру.');}
    function set(mode,k,v,token){
      ensureEpoch(token);if(!validateValue(k,v))throw error('Некорректная запись сохранения.');
      if(!draft.branches[mode])draft.branches[mode]={};
      if(draft.branches[mode][k]===v)return;
      draft.branches[mode][k]=v;dirty=true;
      if(!depth&&!loading)persist();
    }
    function remove(mode,k,token){
      ensureEpoch(token);if(!Object.hasOwn(branch(mode),k))return;
      delete draft.branches[mode][k];dirty=true;if(!depth&&!loading)persist();
    }
    function transaction(fn,{allowVolatile=false}={}){
      if(depth)return fn();
      const previous=copy(draft),wasDirty=dirty;depth++;
      try{
        const result=fn();depth--;
        if(result&&typeof result.then==='function')throw error('Транзакция должна быть синхронной.');
        if(dirty){
          if((loading||!writer)&&allowVolatile)return result;
          persist();
        }
        return result;
      }catch(e){depth=0;draft=previous;dirty=wasDirty;throw e;}
    }
    function select(mode,{allowVolatile=false}={}){
      if(!MODES.includes(mode))throw error('Неизвестный режим.');
      return transaction(()=>{
        if(!draft.branches[mode]){draft.branches[mode]=copy(branch('campaign'));dirty=true;}
        if(draft.mode!==mode){draft.mode=mode;dirty=true;}
      },{allowVolatile});
    }
    function exportSave(){return JSON.stringify({...copy(draft),format:FORMAT,version:VERSION});}
    function importSave(text){
      const next=decode(text,true);if(!next)return {ok:false,message:'Файл не является корректной копией сохранения KNOPIK GO2.'};
      if(!writer||loading)return {ok:false,message:status.message};
      try{transaction(()=>{const revision=draft.revision;draft=copy(next.envelope);draft.revision=revision;dirty=true;});
        epoch++;return {ok:true,message:'Сохранение импортировано. Перезагрузите игру.'};}
      catch(e){return {ok:false,message:status.message||String(e.message)};}
    }
    function retry(){
      if(blocked||!writer)return {ok:false,message:status.message};
      try{if(!dirty){verify();notice('ok','Сохранение готово.');}else persist();return {ok:true,message:status.message};}
      catch{return {ok:false,message:status.message};}
    }
    function external(k){
      if(!alive)return;
      if(k===KEY&&writer){try{if(readRaw(KEY)!==sourceToken)conflict();}catch(e){writeFailure(e);}}
      else if(k===LEASE&&writer){try{if(!owns())conflict();}catch(e){writeFailure(e);}}
    }
    return {get,set,remove,transaction,select,exportSave,importSave,retry,heartbeat,close,external,
      subscribe(fn){subscribers.add(fn);return ()=>subscribers.delete(fn);},
      get activeMode(){return draft.mode;},get epoch(){return epoch;},get status(){return {...status};},get managed(){return KEYS;}};
  }
  function install(win){
    if(win.Go2Storage)return win.Go2Storage;
    let shell=win;try{if(win.top.location.origin===win.location.origin)shell=win.top;}catch{}
    let native;try{native=win.localStorage;}catch(e){native={getItem(){throw e},setItem(){throw e},removeItem(){throw e}};}
    // Capture native methods before shadowing the window property. Non-game
    // keys (launcher, accounts, preferences, other games) keep native behavior.
    const raw={getItem:native.getItem.bind(native),setItem:native.setItem.bind(native),removeItem:native.removeItem.bind(native)};
    let core=shell.__go2SaveCoreV2;
    if(!core){core=makeCore(raw,{locks:shell.navigator?.locks});shell.__go2SaveCoreV2=core;
      const heartbeat=shell.setInterval(()=>core.heartbeat(),4000);
      shell.addEventListener('storage',e=>core.external(e.key));
      shell.addEventListener('pagehide',e=>{if(!e.persisted){shell.clearInterval(heartbeat);core.close();}});
      shell.addEventListener('pageshow',()=>core.heartbeat());}
    let mode=core.activeMode,token=core.epoch;
    const managed=k=>KEYS.has(String(k));
    function names(){const list=[];for(let i=0;i<(native.length??0);i++){const k=native.key?.(i);if(k!==null&&k!==undefined&&!managed(k))list.push(k);}for(const k of KEYS)if(core.get(mode,k)!==null)list.push(k);return list;}
    const methods={getItem(k){k=String(k);return managed(k)?core.get(mode,k):raw.getItem(k);},
      setItem(k,v){k=String(k);return managed(k)?core.set(mode,k,String(v),token):raw.setItem(k,String(v));},
      removeItem(k){k=String(k);return managed(k)?core.remove(mode,k,token):raw.removeItem(k);},
      key(i){return names()[i]??null;},get length(){return names().length;},
      clear(){throw error('Очистка всего хранилища запрещена в игре.');}};
    const facade=new Proxy(methods,{get(target,key){if(typeof key!=='string'||key in target)return Reflect.get(target,key);const value=target.getItem(key);return value===null?undefined:value;},
      set(target,key,value){if(typeof key!=='string')return false;target.setItem(key,value);return true;},
      deleteProperty(target,key){if(typeof key!=='string')return false;target.removeItem(key);return true;}});
    try{Object.defineProperty(win,'localStorage',{configurable:true,value:facade});}
    catch(e){
      // A rare browser may expose a non-configurable Window getter. Restrict
      // the fallback to this realm's native localStorage object only.
      const proto=Object.getPrototypeOf(native);
      for(const k of ['getItem','setItem','removeItem']){const original=proto[k];Object.defineProperty(proto,k,{configurable:true,writable:true,value:function(...args){return this===native?facade[k](...args):original.apply(this,args);}});}
    }
    const notify=st=>{for(const name of ['go2storagechange','go2storagehealth'])win.dispatchEvent(new win.CustomEvent(name,{detail:{...st,mode}}));};
    let unsubscribe=core.subscribe(notify);win.addEventListener('pagehide',e=>{if(!e.persisted){unsubscribe();}});
    const api={validateSlot,validateValue,
      transaction(fn,options){const before=mode,beforeToken=token;try{return core.transaction(fn,options)}catch(e){mode=before;token=beforeToken;throw e;}},
      enterMode(next,options={}){
        try{core.select(next,{allowVolatile:!!options.activate});if(options.activate){mode=next;token=core.epoch;}notify(core.status);return {ok:true,message:core.status.message};}
        catch(e){return {ok:false,message:core.status.message||e.message};}
      },returnCampaign(){return api.enterMode('campaign');},
      exportSave:()=>core.exportSave(),export:()=>core.exportSave(),importSave:text=>core.importSave(text),import:text=>core.importSave(text),retry:()=>core.retry(),
      get status(){return {...core.status,mode};},get canWrite(){return core.status.canWrite;},get mode(){return mode;},get activeMode(){return core.activeMode;}};
    win.Go2Storage=win.SaveHealth=api;
    return api;
  }
  const api={makeCore,install,validateSlot,validateValue,decode,KEYS,KEY,BACKUP,LEASE,FORMAT,VERSION};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else install(root);
})(typeof window!=='undefined'?window:globalThis);
