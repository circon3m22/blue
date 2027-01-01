/* GO2 uses the existing BLUE authentication project, but its progress never
   reaches browser persistence. This transport owns one immutable account
   scope, an in-memory write queue and server CAS operations. */
(function(root){
  'use strict';
  const uidPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const MAX_TEXT=4*1024*1024;
  const isUID=v=>typeof v==='string'&&uidPattern.test(v);
  const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
  function revision(value){const n=typeof value==='string'&&/^\d+$/.test(value)?Number(value):value;if(!Number.isSafeInteger(n)||n<0)throw failure('protocol','Некорректная версия облачного сохранения.');return n}
  function failure(code,message){return Object.assign(new Error(message),{code})}
  function payload(value){
    const text=JSON.stringify(value);
    if(typeof text!=='string'||text.length>MAX_TEXT)throw failure('invalid','Сохранение превышает допустимый размер.');
    const result=JSON.parse(text);
    if(!plain(result)||result.format!=='KNOPIK-GO2-SAVE'||result.version!==2||!plain(result.branches)||!plain(result.branches.campaign))
      throw failure('invalid','Некорректное сохранение KNOPIK GO2.');
    return result;
  }
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const ka=Object.keys(a),kb=Object.keys(b);
    return ka.length===kb.length&&ka.every(k=>own(b,k)&&same(a[k],b[k]));
  }
  function account(raw){try{const id=JSON.parse(raw)?.user?.id;return isUID(id)?id:null}catch{return null}}
  function claims(token){
    try{
      const data=token.split('.');if(data.length!==3)return null;
      const str=data[1].replace(/-/g,'+').replace(/_/g,'/');
      return JSON.parse(root.atob(str.padEnd(Math.ceil(str.length/4)*4,'=')));
    }catch{return null}
  }
  function serverSnapshot(row){
    if(!plain(row)||!own(row,'save')||!own(row,'revision'))throw failure('protocol','Облако вернуло неполный ответ.');
    const rev=revision(row.revision);
    if(row.save===null){if(rev!==0)throw failure('protocol','Облако вернуло отсутствующее сохранение с ненулевой версией.');return{revision:0,envelope:null}}
    if(!rev)throw failure('protocol','Сохранение не имеет серверной версии.');
    return {revision:rev,envelope:payload(row.save)};
  }
  function wallet(row){
    if(!plain(row)||row.rate!==10)throw failure('protocol','Сервер вернул неизвестный курс обмена.');
    return {...row,doubloons:revision(row.doubloons),aura:revision(row.aura)};
  }
  function coins(envelope){
    const text=envelope?.branches?.campaign?.['go2.journal.1'];
    if(text==null)return 0;
    try{const data=JSON.parse(text),value=data?.loot?.['Дублон']??0;return Number.isSafeInteger(value)&&value>=0?value:null}catch{return null}
  }
  function create(opts={}){
    const host=opts.host||root,config=opts.config,auth=opts.client?.auth;
    const native=opts.storage||host.localStorage;
    // Capture the original storage methods before GO2 installs its facade.
    // The only key read here is the already-authorized BLUE auth token.
    const read=native&&native.getItem.bind(native);
    const online=opts.online||(()=>host.navigator?.onLine!==false);
    const fetcher=opts.fetch||host.fetch?.bind(host);
    const uuid=opts.uuid||(()=>host.crypto.randomUUID());
    const subscribers=new Set(),requests=new Set();
    let userId=null,bound=false,invalidated=false,readyPromise=null,committed=null,
      pending=null,queued=null,inFlight=null,exchangePending=null,exchangePromise=null,exchangeCount=null,
      debounce=null,io=Promise.resolve(),subscription=null,stopped=false;
    let state={state:'loading',userId:null,revision:0,message:'Подключаем облако BLUE…',canWrite:false};
    const locked=()=>exchangeCount!==null||exchangePending!==null;
    const pendingUnits=()=>exchangePending?.units??exchangeCount;
    function notice(next,message){
      if(locked()&&(next==='ok'||next==='saving')){next='exchanging';message='Подтверждаем обмен в ратуше…';}
      state={state:next,userId:invalidated?null:userId,revision:committed?.revision??0,message,
        pendingExchange:pendingUnits(),exchangePhase:locked()?(next==='exchanging'?(exchangePending?'confirming':'preparing'):'pending'):null,
        canWrite:!!committed&&!invalidated&&!locked()&&online()&&(next==='ok'||next==='saving')};
      for(const listener of subscribers)try{listener({...state})}catch{}
    }
    function savedAccount(){try{return config?.storageKey?account(read?.(config.storageKey)):null}catch{return null}}
    function invalidate(){
      if(invalidated)return;
      invalidated=true;committed=pending=queued=exchangePending=null;exchangeCount=null;userId=null;bound=false;
      clearTimeout(debounce);debounce=null;
      for(const controller of requests)controller.abort();
      notice('signedout','Сеанс BLUE изменился. Вернитесь в лаунчер и войдите в нужный аккаунт.');
    }
    function current(){
      if(stopped||invalidated)throw failure('signedout','Сеанс BLUE завершён.');
      if(bound&&savedAccount()!==userId){invalidate();throw failure('signedout',state.message)}
    }
    function network(){if(!online()){notice('offline','Нет сети. Игра приостановлена; изменения ожидают отправки в памяти.');throw failure('offline',state.message)}}
    const snapshot=()=>({userId,revision:committed?.revision??0,envelope:copy(committed?.envelope??null)});
    async function deadline(fn){
      let timer;
      try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(failure('network','Сервер BLUE не отвечает. Повторите подключение.')),opts.timeout??15000)})])}
      finally{clearTimeout(timer)}
    }
    if(auth?.onAuthStateChange)try{
      subscription=auth.onAuthStateChange((event,session)=>{
        // Supabase auth callbacks execute inside its own session lock. Do not
        // call getSession/getUser/rpc or await anything from this callback.
        if(bound&&(event==='SIGNED_OUT'||event!=='INITIAL_SESSION'&&session?.user?.id!==userId))invalidate();
      })?.data?.subscription;
    }catch{}
    function checkConfig(){
      if(!auth||!config||!config.storageKey||!fetcher||typeof config.key!=='string')
        throw failure('unavailable','Служба аккаунтов BLUE недоступна. Откройте игру через актуальный лаунчер.');
      let url;
      try{url=new URL(config.url)}catch{throw failure('unavailable','Не настроен сервер BLUE.')}
      if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)
        throw failure('unavailable','Некорректный адрес сервера BLUE.');
      return url.origin+url.pathname.replace(/\/$/,'');
    }
    async function token(){
      current();network();checkConfig();
      const result=await deadline(()=>auth.getSession());
      current();
      if(result?.error)throw failure('auth','Не удалось подтвердить сеанс BLUE. Проверьте подключение.');
      const session=result?.data?.session,id=session?.user?.id,access=session?.access_token;
      if(!isUID(id)||typeof access!=='string'||claims(access)?.sub!==id){
        invalidate();throw failure('signedout',state.message)
      }
      // Pin the JWT to the account that owns this memory queue. A concurrent
      // launcher's signout/login or refresh must never select another bearer
      // inside a mutable supabase-js RPC request.
      if(bound&&id!==userId||savedAccount()!==id){invalidate();throw failure('signedout',state.message)}
      return {id,access};
    }
    async function rpc(name,args={}){
      current();const base=checkConfig(),session=await token();current();
      if(session.id!==userId){invalidate();throw failure('signedout',state.message)}
      const controller=new AbortController();requests.add(controller);
      const timeout=setTimeout(()=>controller.abort(),opts.timeout??15000);
      try{
        const result=await fetcher(base+'/rest/v1/rpc/'+name,{
          method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+session.access,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(args),cache:'no-store',signal:controller.signal});
        current();
        if(result.status===401||result.status===403)throw failure('auth','Сервер BLUE не подтвердил доступ. Войдите в лаунчер снова.');
        if(!result.ok)throw failure('server','Сервер BLUE не выполнил запрос. Повторите позже.');
        const data=await result.json();current();
        return data;
      }catch(e){current();if(e?.code)throw e;throw failure(online()?'network':'offline','Не удалось связаться с сервером BLUE.')}
      finally{clearTimeout(timeout);requests.delete(controller)}
    }
    function report(error){
      if(invalidated||stopped||state.state==='readonly')return;
      notice(!online()||error?.code==='offline'?'offline':'error',error?.message||'Облачное сохранение недоступно.');
    }
    async function load(){
      current();network();
      const first=await token();
      // Verify account ownership with the auth server, not an arbitrary
      // user object placed in localStorage. Subsequent requests stay pinned.
      const response=await deadline(()=>auth.getUser(first.access));
      current();
      if(response?.error||response?.data?.user?.id!==first.id||savedAccount()!==first.id){
        if(savedAccount()!==first.id){invalidate();throw failure('signedout',state.message)}
        throw failure('auth','Аккаунт BLUE не подтверждён сервером. Войдите в лаунчер снова.');
      }
      // The public preload includes game code, but normal entry must not even
      // hydrate a campaign/offer to migrate legacy saves before release. The
      // allowlist uses the identity just verified by the auth server, never
      // the email supplied by the mutable browser session.
      if(opts.authorizePlay){
        const allowed=await opts.authorizePlay(response.data.user);
        current();
        if(savedAccount()!==first.id){invalidate();throw failure('signedout',state.message)}
        if(allowed!==true)throw failure('prelaunch','Предзагрузка уже доступна в BLUE Launcher. Запуск игры для вашего аккаунта откроется после релиза.');
      }
      userId=first.id;bound=true;current();
      committed=serverSnapshot(await rpc('blue_go2_load'));current();
      notice('ok','Облачное сохранение BLUE готово.');return snapshot();
    }
    function ready(){
      try{current()}catch(e){return Promise.reject(e)}
      if(locked())return Promise.reject(failure('pending','Дождитесь подтверждения обмена.'));
      if(state.state==='readonly')return Promise.reject(failure('readonly',state.message));
      if(committed)return Promise.resolve(snapshot());
      if(!readyPromise){
        notice('loading','Подключаем облако BLUE…');
        readyPromise=load().catch(error=>{report(error);throw error}).finally(()=>{readyPromise=null});
      }
      return readyPromise;
    }
    function serial(fn){
      const run=io.then(fn);io=run.catch(()=>{});return run;
    }
    function schedule(){
      if(debounce!==null||!online()||invalidated||stopped||locked()||state.state==='readonly')return;
      debounce=setTimeout(()=>{debounce=null;void flush()},opts.debounce??350);
    }
    function enqueue(envelope){
      current();if(locked())throw failure('pending','Обмен в ратуше ещё не подтверждён.');
      if(!committed||state.state==='readonly')throw failure('readonly','Загрузка сохранения ещё не завершена или обнаружен конфликт.');
      const value=payload(envelope);
      if(!pending&&!queued&&same(value,committed.envelope))return true;
      if(!same(value,queued))queued=value;
      if(online()&&(state.state==='ok'||state.state==='saving')){
        // Signal a pending durable write immediately, including the debounce
        // window. Closing now must never look like an acknowledged save.
        if(state.state==='ok')notice('saving','Ожидает подтверждения BLUE…');
        schedule();
      }
      return true;
    }
    function response(ok){return {ok,status:state.state,...snapshot(),message:state.message}}
    function conflict(message){
      pending=queued=exchangePending=null;exchangeCount=null;
      notice('readonly',message||'В другом сеансе уже сохранён более новый прогресс. Игра приостановлена. Перезагрузите игру, чтобы продолжить с сервера.');
    }
    function blockedExchange(){return {ok:false,status:state.state,userId,revision:committed?.revision??0,envelope:null,message:'Обмен ещё не подтверждён. Завершите его, прежде чем сохранять игру.'}}
    async function drain(){
      try{
        current();
        if(!committed||state.state==='readonly')return response(false);
        network();
        if(!pending&&!queued&&state.state!=='ok'){
          const next=serverSnapshot(await rpc('blue_go2_load'));current();
          if(next.revision!==committed.revision||!same(next.envelope,committed.envelope)){conflict();return response(false)}
        }
        while(pending||queued){
          if(!pending){
            const value=queued;queued=null;if(same(value,committed.envelope))continue;
            pending={id:uuid(),expected:committed.revision,envelope:value};
          }
          const op=pending;
          notice('saving','Сохраняем прогресс в BLUE…');
          const row=await rpc('blue_go2_save',{p_expected_revision:op.expected,p_request_id:op.id,p_save:op.envelope});
          current();
          if(row?.status==='conflict'){conflict();return response(false)}
          if(row?.status!=='applied')throw failure('protocol','Облако не подтвердило запись.');
          const next=serverSnapshot(row);
          if(next.revision!==op.expected+1||!same(next.envelope,op.envelope)){
            conflict();return response(false)
          }
          // The receipt proves this exact write committed; an intervening
          // device may now own a newer revision. Do not resume a stale game
          // from a replayed acknowledgement without checking the current head.
          if(row.fresh===false){
            const latest=serverSnapshot(await rpc('blue_go2_load'));current();
            if(latest.revision!==next.revision||!same(latest.envelope,next.envelope)){conflict();return response(false)}
          }
          committed=next;pending=null;
          if(queued&&same(queued,committed.envelope))queued=null;
        }
        notice('ok','Прогресс сохранён в BLUE.');return response(true);
      }catch(error){report(error);return response(false)}
    }
    function flush(){
      if(locked())return Promise.resolve(blockedExchange());
      if(debounce!==null){clearTimeout(debounce);debounce=null}
      if(inFlight)return inFlight;
      inFlight=serial(drain).finally(()=>{inFlight=null;if(queued&&!pending&&state.state==='ok')schedule()});
      return inFlight;
    }
    async function refresh(){
      if(locked())return blockedExchange();
      return serial(async()=>{
        try{
          current();if(locked())return blockedExchange();network();
          if(!committed)return {ok:false,status:state.state};
          if(state.state==='readonly')return response(false);
          if(pending||queued)return drain();
          const ownVersion=committed.revision,next=serverSnapshot(await rpc('blue_go2_load'));current();
          if(next.revision!==ownVersion||!same(next.envelope,committed.envelope)){conflict();return response(false)}
          notice('ok','Облачное сохранение BLUE готово.');return response(true);
        }catch(e){report(e);return response(false)}
      })
    }
    function exchangeStatus(){
      return serial(async()=>{
        current();network();
        if(!committed||state.state==='readonly')throw failure('readonly','Сначала восстановите подключение к облаку BLUE.');
        // Show the actual cloud balance, including any previously earned
        // coins still waiting in the ordinary save queue.
        if(!locked()&&(pending||queued||state.state!=='ok')){
          const saved=await drain();if(!saved.ok)throw failure('readonly',state.message)
        }
        try{
          const row=wallet(await rpc('get_go2_exchange_status'));
          const rev=revision(row.revision);current();
          if(!locked()&&rev!==committed.revision){conflict();throw failure('readonly',state.message)}
          return {...row,revision:rev,available:!locked()&&row.valid===true&&row.mode==='campaign'};
        }catch(e){if(state.state!=='readonly')report(e);throw e}
      })
    }
    function exchangeConflict(row,transactionApplied=false){
      conflict(transactionApplied?'Обмен уже подтверждён сервером, но сохранение обновилось на другом устройстве. Перезагрузите игру.':'Сохранение обновилось на другом устройстве. Обмен не проведён. Перезагрузите игру.');
      // Never hand the caller a stale/foreign world snapshot to adopt.
      const {save,...rest}=row||{};
      return {...rest,ok:false,status:'conflict',transactionApplied,userId,revision:committed?.revision??0,envelope:null,message:state.message}
    }
    function exchange(units,adopt){
      if(!Number.isSafeInteger(units)||units<=0||units>1000000||typeof adopt!=='function')
        return Promise.reject(failure('invalid','Укажите количество AURA и обработчик облачного сохранения.'));
      try{
        current();network();
        if(!committed||state.state==='readonly')throw failure('readonly','Сначала восстановите подключение к облаку BLUE.');
      }catch(e){return Promise.reject(e)}
      if(exchangePromise)return units===exchangeCount?exchangePromise:Promise.reject(failure('pending','Дождитесь текущего обмена.'));
      if(exchangeCount!==null&&!exchangePending)return Promise.reject(failure('pending','Дождитесь текущего обмена.'));
      if(exchangePending&&exchangePending.units!==units)return Promise.reject(failure('pending','Предыдущий обмен ещё не подтверждён. Повторите то же количество AURA.'));
      // Acquire the transport gate synchronously, before any async auth or
      // save acknowledgement. The storage mirror freezes its live writers
      // before calling this method; no later autosave can enter this queue.
      exchangeCount=units;
      if(debounce!==null){clearTimeout(debounce);debounce=null}
      notice('exchanging','Подтверждаем обмен в ратуше…');
      exchangePromise=serial(async()=>{
        try{
          current();network();
          if(!exchangePending){
            const saved=await drain();if(!saved.ok)throw failure('readonly','Не удалось подтвердить предыдущий прогресс. Обмен остановлен.');
            current();exchangePending={units,id:uuid(),expected:committed.revision,beforeCoins:coins(committed.envelope),adopt};
          }
          const op=exchangePending;
          notice('exchanging','Подтверждаем обмен в ратуше…');
          // Server locks the same CAS save row as blue_go2_save. Only amount
          // and expected revision are supplied, never a new wallet or save.
          const row=wallet(await rpc('exchange_go2_doubloons',{p_units:units,p_request_id:op.id,p_expected_revision:op.expected}));current();
          if(row.status==='conflict')return exchangeConflict(row);
          if(!['applied','insufficient','limit','not_campaign','invalid_save'].includes(row.status)||row.exchange_id!==op.id)
            throw failure('protocol','Сервер не подтвердил обмен. Повторите его, не меняя количество.');
          const next=serverSnapshot(row);
          if(row.status==='applied'){
            const appliedRevision=revision(row.applied_revision);
            if(appliedRevision!==op.expected+1||next.revision<appliedRevision||row.delta!==units||row.spent!==10*units)
              throw failure('protocol','Сервер вернул противоречивый результат обмена.');
            // A replay of a lost acknowledgement may describe a later
            // server world. The currency operation already happened but
            // adopting other-device gameplay into a live frame is unsafe.
            if(next.revision!==appliedRevision)return exchangeConflict(row,true);
            if(next.envelope?.mode!=='campaign'||op.beforeCoins===null||op.beforeCoins-10*units!==row.doubloons||coins(next.envelope)!==row.doubloons)
              return exchangeConflict(row,true);
            // Even a fresh receipt may spend time in transit while another
            // device advances the world. Confirm current head before adopting
            // its economy into this live simulation.
            const latest=serverSnapshot(await rpc('blue_go2_load'));current();
            if(latest.revision!==next.revision||!same(latest.envelope,next.envelope))return exchangeConflict(row,true);
            committed=next;
            const result={...row,ok:true,userId,revision:next.revision,envelope:copy(next.envelope)};
            // Core must synchronously adopt BOTH the mirror and the actual
            // Journey loot closure before writers/gate can resume. Failure
            // cannot be retried as a new currency transaction.
            try{
              const done=op.adopt(result);
              if(done&&typeof done.then==='function'){done.catch?.(()=>{});throw failure('protocol','Обновление игрового баланса должно быть синхронным.')}
              if(done===false)throw failure('protocol','Не удалось обновить игровой баланс.');
            }catch{return exchangeConflict(row,true)}
            current();exchangePending=null;exchangeCount=null;
            notice('ok','Обмен подтверждён сервером BLUE.');
            try{host.dispatchEvent(new host.CustomEvent('blue:aura',{detail:{userId,balance:row.aura,delta:row.fresh?row.delta:0}}))}catch{}
            return result;
          }
          // Definitive refusal must not advance/change the save. The same
          // request is finished, new attempts may use their own UUID.
          if(next.revision!==op.expected||!same(next.envelope,committed.envelope)||row.delta!==0||row.spent!==0)return exchangeConflict(row);
          exchangePending=null;exchangeCount=null;
          notice('ok','Облачное сохранение BLUE готово.');
          return {...row,ok:true,userId,revision:next.revision,envelope:copy(next.envelope)};
        }catch(error){report(error);throw error}
      }).finally(()=>{
        exchangePromise=null;
        if(!exchangePending&&exchangeCount!==null){
          exchangeCount=null;notice(state.state,state.message);
        }
      });
      return exchangePromise;
    }
    const resume=()=>{try{current();if(!locked()&&committed&&online()&&state.state!=='readonly')void refresh()}catch{}};
    const onOffline=()=>{if(bound&&!invalidated&&state.state!=='readonly')notice('offline','Нет сети. Продолжение доступно после подключения к BLUE.')};
    const onStorage=e=>{if(bound&&(e.key===config?.storageKey||e.key===null))try{current()}catch{}};
    const shown=()=>{if(!host.document?.hidden)resume()};
    const events=[['storage',onStorage],['online',resume],['offline',onOffline],['focus',resume],['pageshow',resume]];
    for(const [name,fn] of events)host.addEventListener?.(name,fn);
    host.document?.addEventListener('visibilitychange',shown);
    // A visible idle game may lose server access without a browser offline
    // event (e.g. captive portal). Check periodically, not each render.
    const heartbeat=host.document?host.setInterval?.(shown,15000):null;
    function close(){
      stopped=true;invalidate();for(const [name,fn] of events)host.removeEventListener?.(name,fn);
      host.document?.removeEventListener('visibilitychange',shown);if(heartbeat!=null)host.clearInterval?.(heartbeat);subscription?.unsubscribe?.();subscribers.clear()
    }
    return Object.freeze({ready,enqueue,flush,refresh,exchangeStatus,exchange,close,
      subscribe(fn){subscribers.add(fn);try{fn({...state})}catch{}return()=>subscribers.delete(fn)},get status(){return {...state}},get pendingExchange(){return pendingUnits()}});
  }
  function install(win){
    if(win.Go2Cloud)return win.Go2Cloud;
    let shell=win;
    try{if(win.top.location.origin===win.location.origin)shell=win.top}catch{}
    if(!shell.__go2CloudV1){
      const config=win.BLUE_AUTH||shell.BLUE_AUTH;
      let client;
      try{client=win.BluePlatform?.client||shell.BluePlatform?.client||(config&&win.supabase?.createClient(config.url,config.key,
        {auth:{storageKey:config.storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}))}catch{}
      let storage;try{storage=win.localStorage}catch{}
      // This volatile root policy is fetched outside the child resource pack
      // on every fresh entry. Flipping the release switch does not invalidate
      // the already installed game assets. A missing policy is fail-closed.
      const authorizePlay=async account=>{
        const access=await shell.BlueGo2AccessReady;
        if(typeof access?.canPlay!=='function')throw failure('policy','Не удалось получить правила доступа к KNOPIK GO 2. Проверьте подключение и повторите.');
        return access.canPlay(account);
      };
      shell.__go2CloudV1=create({host:shell,config,client,storage:storage||{getItem(){return null}},authorizePlay});
      shell.bindGo2Time?.({cloud:shell.__go2CloudV1,client,storage});
      shell.addEventListener?.('pagehide',e=>{if(!e.persisted){shell.__go2CloudV1?.close();delete shell.__go2CloudV1}});
    }
    win.Go2Cloud=shell.__go2CloudV1;return win.Go2Cloud;
  }
  const api=Object.freeze({create,install});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else install(root);
})(typeof window!=='undefined'?window:globalThis);
