/* GO2 server-only save mirror. The landscape shell owns a single in-memory
   draft for its game documents. Native storage is used only for device
   preferences and explicitly confirmed migration of old saves. */
(function(root){
  'use strict';
  const FORMAT='KNOPIK-GO2-SAVE', VERSION=2, KEY='go2.save.store.v2', BACKUP='go2.save.backup.v2', LEASE='go2.save.writer.v2';
  const KEYS=new Set(['go2.armory.1','go2.rescue.1','go2.delivery.2','go2.journal.1','go2.keep.1','go2.started',
    'go2.save.auto','go2.save.manual','go2.save.previous','go2.campaign.1','go2.winter.1','go2.winter.date','go2.fieldbook.1','go2.storyjournal.1',
    'go2.outposts.2','go2.world-events.1','go2.destruction.1','go2.ident.v5.seen']);
  const QUARANTINE='go2.save.damaged.v2';
  const MODES=['campaign','replay','creative'], MAX_TEXT=4*1024*1024;
  const OWNER='blue:legacy-save-owner:go2';
  const META=new Set([KEY,BACKUP,LEASE,QUARANTINE]);
  const HISTORICAL=new Set([...KEYS].filter(k=>k!=='go2.ident.v5.seen'));
  const PREFERENCES=new Set(['go2.music','go2-camera-view','go2-flight-graphics','go2-south-graphics','go2-south-peaceful']);
  const managed=k=>typeof k==='string'&&k.startsWith('go2.')&&!META.has(k)&&!PREFERENCES.has(k)&&!k.startsWith('go2.pref.');
  const validKey=k=>managed(k)&&k.length<=128&&/^go2\.[A-Za-z0-9_.:-]+$/.test(k);
  const MAX_KEYS=512, SEND_LIMIT=MAX_TEXT-8192; // JSONB textual separator headroom
  const byteSize=s=>typeof TextEncoder==='undefined'?s.length:new TextEncoder().encode(s).length;
  const stages=new Set(['intro:approach','intro:reveal','intro:drift','intro:gorge','intro:avalanche','intro:whiteout','intro:shelter','intro:arrival',
    'chapter:journal','chapter:wind','chapter:record','chapter:sleep','chapter:sleeping','chapter:waking','chapter:clean','chapter:equip',
    'chapter:approach','chapter:descent','chapter:river','chapter:crossing','chapter:crossed','voyage']);
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)!==null;
  const finite=v=>typeof v==='number'&&Number.isFinite(v);
  const int=v=>Number.isSafeInteger(v)&&v>=0;
  const safeObj=v=>plain(v)&&!Object.keys(v).some(k=>k==='__proto__'||k==='constructor'||k==='prototype');
  const parse=text=>{try{return JSON.parse(text)}catch{return null}};
  const copy=v=>JSON.parse(JSON.stringify(v));
  const slotKey=k=>['go2.save.auto','go2.save.manual','go2.save.previous'].includes(k);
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
  const JOURNAL='go2.journal.1',DOUBLOON='Дублон';
  // Currency is the current campaign balance, not a field that can rewind
  // when an older position/checkpoint is restored. This does not certify
  // client-authored gameplay earnings; it prevents ordinary slot rollback.
  function journalDoubloons(text){
    if(text==null||text==='null')return 0;
    const journal=parse(text);if(!journalData(journal))throw error('Некорректный журнал дублонов.');
    const value=journal.loot?.[DOUBLOON]??0;
    if(!int(value))throw error('Некорректный баланс дублонов.');return value;
  }
  function withDoubloons(text,amount){
    if(!int(amount))throw error('Некорректный баланс дублонов.');
    if((text==null||text==='null')&&!amount)return text;
    const journal=text==null||text==='null'?{tiles:[],loot:{}}:parse(text);
    if(!journalData(journal))throw error('Некорректный журнал сохранения.');
    journal.loot??={};journal.loot[DOUBLOON]=amount;return JSON.stringify(journal);
  }
  function preserveWallet(branch,amount){
    const current=withDoubloons(branch[JOURNAL]??null,amount);
    if(current!=null)branch[JOURNAL]=current;
    for(const key of ['go2.save.auto','go2.save.manual','go2.save.previous']){
      if(!branch[key])continue;const slot=parse(branch[key]);
      if(!validateSlot(slot)||slot.winter||!Array.isArray(slot.state))continue;
      slot.state[2]=withDoubloons(slot.state[2],amount);branch[key]=JSON.stringify(slot);
    }
  }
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
    if(!validKey(k)||!boundedText(v))return false;
    if(!KEYS.has(k))return true;
    if(slotKey(k))return validateSlot(parse(v));
    if(k==='go2.campaign.1')return v==='winter'||v==='island';
    if(k==='go2.winter.1')return stages.has(v);
    if(k==='go2.winter.date')return /^(?:0|[1-9]\d{0,15})$/.test(v)&&Number(v)<=8.64e15;
    if(k==='go2.rescue.1')return stateEntry(0,v);
    if(k==='go2.started'||k==='go2.ident.v5.seen')return v==='1'||v==='0';
    const data=parse(v);if(!safeObj(data))return false;
    if(k==='go2.armory.1')return arsenal(data);
    if(k==='go2.keep.1')return keepData(data);
    if(k==='go2.delivery.2')return deliveryData(data);
    if(k==='go2.fieldbook.1')return (data.ids==null||Array.isArray(data.ids)&&data.ids.every(x=>typeof x==='string'))&&(data.places==null||safeObj(data.places));
    if(k==='go2.journal.1')return journalData(data);
    return true;
  }
  function cleanValues(input,strict=false){
    if(!safeObj(input)||Object.keys(input).length>MAX_KEYS)return null;
    const values={},invalid=[];
    for(const [k,v] of Object.entries(input)){
      if(validateValue(k,v))values[k]=v;
      else invalid.push(k);
    }
    return strict&&invalid.length?null:{values,invalid};
  }
  function blank(values={}){return {format:FORMAT,version:VERSION,revision:0,mode:'campaign',branches:{campaign:values},savedAt:0,writer:''};}
  function decode(text,strict=false){
    if(!boundedText(text)||byteSize(text)>MAX_TEXT)return null;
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
  const same=(a,b)=>{
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  };
  const equivalent=(a,b)=>a&&b&&a.mode===b.mode&&same(a.branches,b.branches);
  function rawKeys(raw){return typeof raw.keys==='function'?raw.keys():[...KEYS,...META].filter(k=>raw.getItem(k)!==null);}
  function localLegacy(raw,uid){
    // Historical GO2 versions used unscoped names. Never infer ownership
    // from a currently signed-in account; an explicit choice is required.
    let marker,names;try{marker=raw.getItem(OWNER);names=rawKeys(raw);}catch{return null;}
    const prefix='blue:save:'+uid+':go2:';
    const rowsFor=p=>new Map(names.filter(k=>k.startsWith(p)&&(p||k.startsWith('go2.'))).map(k=>[k.slice(p.length),k])
      .filter(([k])=>managed(k)||META.has(k)).map(([k,full])=>[k,{full,value:raw.getItem(full)}]).filter(([,r])=>r.value!==null));
    let rows,scope=prefix,owned=true;try{rows=rowsFor(prefix);}catch{return null;}
    if(!rows.size){
      try{rows=rowsFor('');}catch{return null;}scope='';owned=marker===uid;
      if(rows.size&&marker&&marker!==uid)return {blocked:true,owned:false,scope,rows:new Map()};
    }
    // A standalone viewed-film flag is not an old campaign. Keep its local
    // bytes unclaimed; include it as before whenever actual progress exists.
    if(!rows.size||[...rows.keys()].every(k=>k===LEASE||k==='go2.ident.v5.seen'))return null;
    const rawEnvelope=rows.get(KEY)?.value??null,backup=rows.get(BACKUP)?.value??null;
    const main=rawEnvelope&&decode(rawEnvelope,true),fallback=backup&&decode(backup,true);
    let envelope=main?.envelope??fallback?.envelope??null,partial=!!rawEnvelope&&!main;
    if(!envelope){
      const simple=Object.fromEntries([...rows].filter(([k])=>managed(k)).map(([k,r])=>[k,r.value]));
      const cleaned=cleanValues(simple)||{values:{},invalid:[]};
      partial=partial||!!cleaned.invalid.length||!!backup;
      if(Object.keys(cleaned.values).length)envelope=blank(cleaned.values);
    }
    // The old journal managed a fixed list. An independent native key (such
    // as the completed mandatory opening or a future discovery) must not be
    // lost merely because a v2 envelope also exists. Never resurrect old
    // known campaign keys from obsolete bare copies after an intentional reset.
    if(envelope&&(main||fallback)){
      const extra=[...rows].filter(([k,r])=>managed(k)&&!HISTORICAL.has(k)&&validateValue(k,r.value));
      for(const [k,r] of extra){
        if(!Object.hasOwn(envelope.branches.campaign,k))envelope.branches.campaign[k]=r.value;
        if(k==='go2.ident.v5.seen')for(const b of Object.values(envelope.branches))if(!Object.hasOwn(b,k))b[k]=r.value;
      }
    }
    if(envelope&&(byteSize(JSON.stringify(envelope))>SEND_LIMIT||Object.values(envelope.branches).some(b=>Object.keys(b).length>MAX_KEYS))){envelope=null;partial=true}
    return {owned,scope,rows,envelope,partial,marker};
  }
  function cleanLegacyAfterAck(raw,legacy,uid,envelope){
    if(!legacy?.envelope||!equivalent(legacy.envelope,envelope))return false;
    try{
      if(!legacy.scope&&raw.getItem(OWNER)!==uid)return false;
      // All deletion is compare-before-remove. Concurrent old versions or
      // any foreign-account changes make the original remain intact.
      if([...legacy.rows.values()].some(r=>raw.getItem(r.full)!==r.value))return false;
      for(const [k,r] of legacy.rows){
        if(legacy.partial){
          // Do not discard corrupt input or a valid but different local
          // branch when only the fallback/partial data could be uploaded.
          if(managed(k)&&envelope.branches.campaign[k]===r.value)raw.removeItem(r.full);
          else if((k===KEY||k===BACKUP)&&equivalent(decode(r.value,true)?.envelope,envelope))raw.removeItem(r.full);
        }else if(k!==QUARANTINE)raw.removeItem(r.full);
      }
      return true;
    }catch{return false;}
  }
  function makeCore(raw,cloudSource,opts={}){
    const cloud=()=>typeof cloudSource==='function'?cloudSource():cloudSource;
    const now=opts.now||Date.now,id=opts.owner||('go2-'+Math.random().toString(36).slice(2)+'-'+now());
    const subscribers=new Set();let userId=null,draft=blank(),epoch=0,depth=0,dirty=false,hydrated=false,invalidated=false;
    let resetting=false;
    let legacy=null,pendingMigration=false,pendingEnvelope=null,readyPromise=null,subscribed=false,closed=false,localError=null,exchangeOp=null,exchangeTask=null;
    let legacyState={kind:'none',needsChoice:false,canImport:false,owned:false,message:''};
    let status={state:'loading',canWrite:false,revision:0,userId:null,message:'Подключаем облачное сохранение…'};
    function notify(next){
      status={...status,...next,userId:invalidated?null:userId??next.userId??null};
      for(const fn of subscribers)try{fn({...status})}catch{}
    }
    function invalidate(){
      if(invalidated)return;invalidated=true;hydrated=false;epoch++;draft=blank();legacy=null;pendingEnvelope=null;dirty=false;exchangeOp=null;
      notify({state:'signedout',canWrite:false,message:'Аккаунт BLUE изменился. Войдите заново, чтобы открыть свой прогресс.'});
    }
    function onCloud(s){
      if(closed||invalidated)return;
      if(s.state==='signedout'||userId&&s.userId&&s.userId!==userId){invalidate();return;}
      if(pendingMigration){notify({...s,state:s.state==='ok'?'migration':s.state,canWrite:false});return;}
      if(localError){notify({...s,state:'error',canWrite:false,message:localError});return;}
      if(exchangeOp&&!['offline','error','readonly','signedout'].includes(s.state)){notify({...s,state:'exchanging',canWrite:false,message:'Подтверждаем обмен дублонов в BLUE…'});return;}
      if(s.state==='ok'&&hydrated&&legacyState.needsChoice){notify({...s,state:'migration',canWrite:false,message:legacyState.message});return;}
      notify({...s,canWrite:hydrated&&!!s.canWrite});
    }
    function fence(){
      const s=cloud()?.status;
      if(s?.state==='signedout'||userId&&s?.userId&&s.userId!==userId)invalidate();
      if(invalidated||closed)throw error('Аккаунт BLUE недоступен. Перезагрузите игру.');
    }
    function ensureReady(){
      fence();
      if(!hydrated||legacyState.needsChoice)throw error('Облачное сохранение ещё не открыто.');
    }
    function ensureEpoch(token){ensureReady();if(token!==epoch)throw error('Состояние изменено. Перезагрузите игру.');}
    function validateCloudEnvelope(value){
      if(value===null)return blank();
      const parsed=decode(JSON.stringify(value),true);
      if(!parsed)throw error('Сервер вернул неизвестный или повреждённый сейв. Новая игра не создаётся поверх него.');
      return parsed.envelope;
    }
    function describeLegacy(current){
      if(!legacy)return {kind:'none',needsChoice:false,canImport:false,owned:false,message:''};
      if(legacy.blocked)return {kind:'blocked',needsChoice:false,canImport:false,owned:false,message:'Старое локальное сохранение другого аккаунта оставлено нетронутым.'};
      if(!legacy.envelope)return {kind:'corrupt',needsChoice:true,canImport:false,owned:legacy.owned,message:'Старый локальный сейв повреждён. Он оставлен на устройстве; заменить облачные данные им нельзя.'};
      if(current!==null){
        return {kind:'existing',needsChoice:true,canImport:false,owned:legacy.owned,message:'В аккаунте уже есть облачный прогресс. Местный сейв не будет автоматически смешан с ним или удалён.'};
      }
      return {kind:'available',needsChoice:true,canImport:true,owned:legacy.owned,message:legacy.partial?'Найден старый сейв. Доступную корректную часть можно перенести только в свой аккаунт; повреждённые записи останутся на устройстве.':'Найден старый сейв на этом устройстве. Подтвердите, что он принадлежит вам, чтобы перенести его в свой аккаунт BLUE.'};
    }
    function ready(){
      if(hydrated&&!invalidated)return Promise.resolve({userId,revision:status.revision,legacy:{...legacyState}});
      if(readyPromise)return readyPromise;
      readyPromise=(async()=>{
        fence();
        const c=cloud();if(!c)throw error('Не удалось подключить службу BLUE.');
        if(!subscribed){c.subscribe(onCloud);subscribed=true;}
        const response=await c.ready();fence();
        if(!response?.userId)throw error('Не удалось подтвердить аккаунт BLUE.');
        userId=response.userId;
        if(c.status?.userId&&c.status.userId!==userId){invalidate();throw error('Аккаунт BLUE изменился.');}
        draft=validateCloudEnvelope(response.envelope);
        legacy=localLegacy(raw,userId);
        // If a former transfer committed remotely but the tab closed before
        // removal, an authenticated, identical server save can prove it now.
        if(legacy?.owned&&response.envelope&&equivalent(legacy.envelope,draft)&&cleanLegacyAfterAck(raw,legacy,userId,draft))legacy=null;
        // A confirmed reset must not offer to restore an obsolete device copy.
        if(draft.branches.campaign['go2.freshStart']==='1')legacy=null;
        legacyState=describeLegacy(response.envelope);
        hydrated=true;epoch++;
        notify({...c.status,state:legacyState.needsChoice?'migration':'ok',canWrite:!legacyState.needsChoice&&!!c.status.canWrite,
          revision:response.revision,message:legacyState.needsChoice?legacyState.message:c.status.message});
        return {userId,revision:response.revision,legacy:{...legacyState}};
      })().catch(e=>{
        readyPromise=null;if(!invalidated){
          const c=cloud();
          notify({...c?.status,state:c?.status?.state==='signedout'?'signedout':c?.status?.state==='offline'?'offline':'error',canWrite:false,message:e?.message||'Облачное сохранение недоступно.'});
        }throw e;
      });
      return readyPromise;
    }
    function payload(){
      const next={...copy(draft),revision:draft.revision+1,savedAt:now(),writer:id};
      const text=JSON.stringify(next);
      if(byteSize(text)>SEND_LIMIT||Object.values(next.branches).some(b=>Object.keys(b).length>MAX_KEYS))throw error('Размер или число записей сохранения слишком велико. Прогресс пока в памяти.','QuotaExceededError');
      return next;
    }
    function publish(){
      if(!dirty)return;
      ensureReady();
      const next=payload();
      localError=null;cloud().enqueue(next);
      draft=next;dirty=false;
    }
    function finishMigration(){
      return (async()=>{
        let result=await cloud().flush();fence();
        if(!result?.ok||result.userId!==userId||!equivalent(result.envelope,pendingEnvelope)){
          return {ok:false,message:result?.message||'Сервер ещё не подтвердил перенос. Исходный сейв не удалён.',status:result?.status};
        }
        // Confirm exact branch data, not merely a successful HTTP status.
        // On conflict or lost ACK the original stays and no game starts.
        const removed=cleanLegacyAfterAck(raw,legacy,userId,result.envelope);
        draft=validateCloudEnvelope(result.envelope);legacy=null;pendingMigration=false;pendingEnvelope=null;epoch++;
        legacyState={kind:'none',needsChoice:false,canImport:false,owned:true,message:''};
        notify({...cloud().status,state:'ok',canWrite:!!cloud().status.canWrite,
          revision:result.revision,message:removed?'Старый сейв перенесён в ваш аккаунт BLUE.':'Сейв перенесён. Изменившиеся или повреждённые местные записи не удалены.'});
        return {ok:true,message:status.message,revision:result.revision};
      })();
    }
    let choosing=null;
    function resolveLegacy(choice){
      if(choosing)return choosing;
      const task=async()=>{
        await ready();fence();
        if(!legacyState.needsChoice)return {ok:true,message:status.message};
        if(pendingMigration){
          if(choice!=='import')return {ok:false,message:'Перенос уже отправлен. Дождитесь ответа сервера; местные данные остаются.'};
          return finishMigration();
        }
        if(choice==='skip'){
          legacy=null;legacyState={kind:'none',needsChoice:false,canImport:false,owned:false,message:''};
          notify({...cloud().status});return {ok:true,message:'Открыт облачный прогресс. Местные записи не изменены.'};
        }
        if(choice!=='import'||!legacyState.canImport||!legacy?.envelope)return {ok:false,message:'Этот локальный сейв нельзя перенести автоматически.'};
        const transfer=async()=>{
          fence();
          // Recheck identity, bytes and ownership under the shared browser
          // lock. Only a verified claimant can reserve an unscoped save.
          const current=localLegacy(raw,userId);
          if(!current?.envelope||current.blocked||!same([...legacy.rows],[...current.rows])||legacy.scope!==current.scope)
            return {ok:false,message:'Локальный сейв изменился. Он не перенесён; перезагрузите игру.'};
          if(!current.scope){
            const owner=raw.getItem(OWNER);
            if(owner&&owner!==userId)return {ok:false,message:'Этот сейв принадлежит другому аккаунту.'};
            if(!owner)raw.setItem(OWNER,userId);
            if(raw.getItem(OWNER)!==userId)return {ok:false,message:'Не удалось подтвердить владельца старого сейва.'};
          }
          fence();
          pendingEnvelope=copy(current.envelope);legacy=current;
          pendingMigration=true;
          try{cloud().enqueue(pendingEnvelope)}catch(e){pendingMigration=false;pendingEnvelope=null;throw e;}
          return finishMigration();
        };
        return opts.locks?.request?opts.locks.request('go2-cloud-legacy-transfer',{mode:'exclusive'},transfer):transfer();
      };
      choosing=task().catch(e=>({ok:false,message:String(e?.message||e)})).finally(()=>{choosing=null});return choosing;
    }
    function branch(mode){return draft.branches[mode]||{};}
    function get(mode,k){ensureReady();return branch(mode)[k]??null;}
    function names(mode){ensureReady();return Object.keys(branch(mode));}
    function changed(){
      dirty=true;
      if(!depth)try{publish()}catch(e){
        if(e.name==='QuotaExceededError'){localError=e.message;notify({state:'error',canWrite:false,message:e.message});}
        throw e;
      }
    }
    function assertWritable(){
      if(resetting)throw error('Идёт сброс прогресса.');
      ensureReady();
      if(exchangeOp)throw error('Дождитесь подтверждения обмена дублонов.');
      if(['readonly','signedout','loading','exchanging'].includes(cloud().status?.state))throw error(cloud().status.message||'Запись пока недоступна.');
    }
    function set(mode,k,v,token){
      ensureEpoch(token);assertWritable();
      if(!MODES.includes(mode)||!validateValue(k,v))throw error('Некорректная запись сохранения.');
      if(!draft.branches[mode])draft.branches[mode]={};
      if(!Object.hasOwn(draft.branches[mode],k)&&Object.keys(draft.branches[mode]).length>=MAX_KEYS)throw error('Слишком много записей в одном режиме.','QuotaExceededError');
      if(draft.branches[mode][k]===v)return;
      draft.branches[mode][k]=v;changed();
    }
    function remove(mode,k,token){
      ensureEpoch(token);assertWritable();
      if(!Object.hasOwn(branch(mode),k))return;
      delete draft.branches[mode][k];changed();
    }
    function transaction(fn){
      assertWritable();if(depth)return fn();
      const previous=copy(draft),wasDirty=dirty;depth++;
      try{
        const result=fn();depth--;
        if(result&&typeof result.then==='function')throw error('Транзакция должна быть синхронной.');
        if(dirty)publish();return result;
      }catch(e){depth=0;if(!invalidated){draft=previous;dirty=wasDirty;}throw e;}
    }
    function select(mode){
      if(!MODES.includes(mode))throw error('Неизвестный режим.');
      return transaction(()=>{
        if(!draft.branches[mode]){draft.branches[mode]=copy(branch('campaign'));dirty=true;}
        if(draft.mode!==mode){draft.mode=mode;dirty=true;}
      });
    }
    async function flush(){
      try{
        ensureReady();if(exchangeOp)return {ok:false,status:status.state,message:'Обмен ещё не завершён.'};if(dirty)publish();
        const result=await cloud().flush();fence();return {...result,message:result.message||status.message};
      }catch(e){return {ok:false,message:String(e.message||e),status:status.state};}
    }
    // The old worlds stay fenced even if the acknowledgement is lost.
    // Retry the same queued write, never save their last checkpoint on exit.
    async function resetProgress(){
      try{
        ensureReady();
        if(!resetting){
          assertWritable();
          if(depth)throw error('Дождитесь сохранения прогресса.');
          const token=epoch, prior=await flush();
          if(!prior.ok)return prior;
          ensureEpoch(token);assertWritable();
          if(!cloud().status.canWrite)throw error('Для сброса подключитесь к BLUE.');
          transaction(()=>{
            const previous=draft.revision;
            draft=blank({'go2.campaign.1':'winter','go2.freshStart':'1'});
            draft.revision=previous;dirty=true;
          });
          resetting=true;epoch++;
        }
        const result=await flush();
        if(!result.ok)return result;
        if(!same(result.envelope,draft))throw error('Сервер не подтвердил сброс.');
        return {ok:true};
      }catch(e){return {ok:false,message:String(e.message||e)};}
    }
    async function importSave(text){
      const next=decode(text,true);if(!next)return {ok:false,message:'Файл не является корректной копией сохранения KNOPIK GO2.'};
      try{
        assertWritable();
        if(!cloud().status.canWrite)return {ok:false,message:'Подключитесь к BLUE перед импортом.'};
        const amount=journalDoubloons(draft.branches.campaign[JOURNAL]);
        transaction(()=>{const revision=draft.revision;draft=copy(next.envelope);draft.revision=revision;preserveWallet(draft.branches.campaign,amount);dirty=true;});
        const result=await flush();if(!result.ok)return result;
        epoch++;return {ok:true,message:'Сохранение записано в аккаунт BLUE. Перезагрузите игру.'};
      }catch(e){return {ok:false,message:String(e.message||e)};}
    }
    function exchange(units,applyLive){
      try{
        ensureReady();if(draft.mode!=='campaign')throw error('Обмен доступен только в кампании.');
        if(!int(units)||!units||typeof (exchangeOp?.applyLive||applyLive)!=='function')throw error('Некорректный обмен дублонов.');
        if(exchangeOp&&exchangeOp.units!==units)throw error('Повторите предыдущий обмен тем же количеством.');
        if(exchangeTask)return exchangeTask;
        if(!exchangeOp){
          assertWritable();if(!cloud().status.canWrite)throw error('Подключитесь к BLUE перед обменом.');
          if(depth)throw error('Дождитесь сохранения прогресса.');if(dirty)publish();
          exchangeOp={units,applyLive};
          notify({...cloud().status,state:'exchanging',canWrite:false,message:'Подтверждаем обмен дублонов в BLUE…'});
        }
        const op=exchangeOp;
        const adopt=result=>{
          fence();if(exchangeOp!==op||result.userId!==userId||!int(result.revision)||!int(result.doubloons))throw error('Подтверждение обмена не соответствует аккаунту.');
          const next=validateCloudEnvelope(result.envelope);
          if(next.mode!=='campaign'||journalDoubloons(next.branches.campaign[JOURNAL])!==result.doubloons)throw error('Баланс в облачном сейве не совпадает с обменом.');
          // Adopt the debit before touching the world; the callback reads the
          // authoritative mirror and updates Journey's existing in-memory loot.
          draft=next;dirty=false;localError=null;
          const applied=op.applyLive(result);if(applied!==true)throw error('Не удалось обновить игровой баланс. Перезагрузите игру.');
          exchangeOp=null;
        };
        exchangeTask=Promise.resolve().then(async()=>{
          try{
            const result=await cloud().exchange(units,adopt);fence();
            if(result?.ok&&result.status!=='applied'){exchangeOp=null;onCloud(cloud().status);}
            if(result?.ok&&result.status==='applied'&&exchangeOp===op)throw error('Сервер подтвердил обмен, но мир не обновлён. Перезагрузите игру.');
            return {...result,ok:!!result?.ok,message:result?.message||status.message};
          }catch(e){if(!cloud()?.pendingExchange&&cloud()?.status?.state!=='readonly'&&!invalidated){exchangeOp=null;onCloud(cloud().status)}return {ok:false,status:cloud()?.status?.state||'error',message:String(e?.message||e)}}
        }).finally(()=>{exchangeTask=null;});return exchangeTask;
      }catch(e){return Promise.resolve({ok:false,status:status.state,message:String(e?.message||e)})}
    }
    function retry(){return exchangeOp?exchange(exchangeOp.units,exchangeOp.applyLive):flush();}
    function restoreJournal(value,mode){ensureReady();return mode==='campaign'?withDoubloons(value,journalDoubloons(branch(mode)[JOURNAL])):value;}
    function coins(mode='campaign'){ensureReady();return journalDoubloons(branch(mode)[JOURNAL]);}
    function close(){
      closed=true;hydrated=false;epoch++;draft=blank();legacy=null;pendingEnvelope=null;subscribers.clear();
    }
    return {ready,resolveLegacy,get,names,set,remove,transaction,select,flush,resetProgress,importSave,exchange,retry,restoreJournal,coins,close,
      exportSave(){ensureReady();if(exchangeOp)throw error('Дождитесь подтверждения обмена.');return JSON.stringify(copy(draft));},
      subscribe(fn){subscribers.add(fn);return ()=>subscribers.delete(fn);},
      get activeMode(){return draft.mode;},get epoch(){return epoch;},get status(){try{fence()}catch{}return {...status};},
      get initialized(){return hydrated&&!invalidated&&!legacyState.needsChoice;},get legacy(){return {...legacyState};},
      get managed(){return new Set([...KEYS,...Object.values(draft.branches).flatMap(Object.keys)]);}};
  }
  function install(win){
    if(win.Go2Storage)return win.Go2Storage;
    let shell=win;try{if(win.top.location.origin===win.location.origin)shell=win.top;}catch{}
    let native;try{native=win.localStorage;}catch(e){native={getItem(){throw e},setItem(){throw e},removeItem(){throw e}};}
    // Captured native methods cannot be redirected through the facade.
    // The persistent landscape shell owns the mirror; standby winter/island
    // documents share it without copying any data into localStorage.
    const raw={getItem:native.getItem.bind(native),setItem:native.setItem.bind(native),removeItem:native.removeItem.bind(native),
      keys:()=>Array.from({length:native.length||0},(_,i)=>native.key(i)).filter(k=>typeof k==='string')};
    let core=shell.__go2CloudSaveCoreV2;
    if(!core){
      core=makeCore(raw,()=>shell.Go2Cloud,{locks:shell.navigator?.locks});shell.__go2CloudSaveCoreV2=core;
      shell.addEventListener('beforeunload',e=>{
        const s=core.status;
        // A tab may be closed while offline. The browser's native warning is
        // the only honest protection; no progress gets silently cached.
        if(core.initialized&&['saving','exchanging','offline','error','readonly'].includes(s.state)){e.preventDefault();e.returnValue='';}
      });
    }
    const reserved=k=>META.has(k)||managed(k), sync=()=>{if(token===null&&core.initialized){token=core.epoch;mode=core.activeMode;}};
    let mode=core.activeMode,token=core.initialized?core.epoch:null;
    function names(){const list=raw.keys().filter(k=>!reserved(k));if(core.initialized){sync();list.push(...core.names(mode));}return list;}
    const methods={getItem(k){k=String(k);sync();return META.has(k)?null:managed(k)?core.get(mode,k):raw.getItem(k);},
      setItem(k,v){k=String(k);sync();if(META.has(k))throw error('Старое локальное хранилище закрыто.');return managed(k)?core.set(mode,k,String(v),token):raw.setItem(k,String(v));},
      removeItem(k){k=String(k);sync();if(META.has(k))return;return managed(k)?core.remove(mode,k,token):raw.removeItem(k);},
      key(i){return names()[i]??null;},get length(){return names().length;},
      clear(){throw error('Очистка всего хранилища запрещена в игре.');}};
    const facade=new Proxy(methods,{get(target,key){if(typeof key!=='string'||key in target)return Reflect.get(target,key);const value=target.getItem(key);return value===null?undefined:value;},
      set(target,key,value){if(typeof key!=='string')return false;target.setItem(key,value);return true;},
      deleteProperty(target,key){if(typeof key!=='string')return false;target.removeItem(key);return true;}});
    try{Object.defineProperty(win,'localStorage',{configurable:true,value:facade});}
    catch(e){
      const proto=Object.getPrototypeOf(native);
      for(const k of ['getItem','setItem','removeItem']){
        const original=proto[k];Object.defineProperty(proto,k,{configurable:true,writable:true,value:function(...args){return this===native?facade[k](...args):original.apply(this,args);}});
      }
    }
    const notify=st=>{for(const name of ['go2storagechange','go2storagehealth'])win.dispatchEvent(new win.CustomEvent(name,{detail:{...st,mode}}));};
    const unsubscribe=core.subscribe(notify);win.addEventListener('pagehide',e=>{if(!e.persisted)unsubscribe();});
    const api={validateSlot,validateValue,
      async ready(){const result=await core.ready();sync();return {...result,legacy:core.legacy};},
      async resolveLegacy(choice){const result=await core.resolveLegacy(choice);sync();return result;},
      subscribe:fn=>core.subscribe(fn),
      // A child needs the same cloud mirror synchronously BEFORE any game
      // scripts run, even if its own save-store resource is unavailable.
      installFrame(child){if(win!==shell||!core.initialized||child.parent!==shell||child.location.origin!==shell.location.origin)throw error('Облачная оболочка игры не готова.');return install(child);},
      transaction(fn){sync();const before=mode,beforeToken=token;try{return core.transaction(fn)}catch(e){mode=before;token=beforeToken;throw e;}},
      enterMode(next,options={}){
        sync();try{core.select(next);if(options.activate){mode=next;token=core.epoch;}notify(core.status);return {ok:true,message:core.status.message};}
        catch(e){return {ok:false,message:core.status.message||e.message};}
      },returnCampaign(){return api.enterMode('campaign');},
      exportSave:()=>core.exportSave(),export:()=>core.exportSave(),importSave:text=>core.importSave(text),import:text=>core.importSave(text),
      resetProgress:()=>core.resetProgress(),flush:()=>core.flush(),retry:()=>core.retry(),
      exchange(units,applyLive){sync();if(mode!=='campaign'||core.activeMode!=='campaign')return Promise.resolve({ok:false,status:'not_campaign',message:'Обмен доступен только в кампании.'});return core.exchange(units,applyLive)},
      restoreJournal:value=>{sync();return core.restoreJournal(value,mode);},coins:()=>{sync();return core.coins(mode)},
      get legacy(){return core.legacy;},
      get status(){return {...core.status,mode};},get canWrite(){return core.status.canWrite;},get mode(){sync();return mode;},get activeMode(){return core.activeMode;}};
    win.Go2Storage=win.SaveHealth=api;return api;
  }
  const api={makeCore,install,validateSlot,validateValue,decode,KEYS,KEY,BACKUP,LEASE,FORMAT,VERSION,managed,localLegacy,OWNER,equivalent,journalDoubloons,withDoubloons,preserveWallet};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else install(root);
})(typeof window!=='undefined'?window:globalThis);
