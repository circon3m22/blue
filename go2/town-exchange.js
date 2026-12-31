// The records desk uses the current cloud CAMPAIGN journal and the same
// BLUE AURA wallet as KNOPIK GO. No debit or credit is ever guessed locally.
// The save mirror owns atomic adoption of the server receipt and live loot.
globalThis.TownExchange=(()=>{
  const RATE=10, MAX=1000000, isWhole=n=>Number.isSafeInteger(n)&&n>=0;
  function near(h,p,u,v){
    return !!h&&h.i===25&&h.name==='Ратуша'&&!h.ruin&&h.level<.3&&
      !!p&&Math.abs(p.y-h.base-.115)<.85&&v>=-1.82&&v<=-1.25&&Math.abs(u)<2.05;
  }
  function balance(dto){
    if(!dto||dto.rate!==RATE||!isWhole(dto.doubloons)||!isWhole(dto.aura)||dto.valid===false||dto.available===false)return null;
    return {doubloons:dto.doubloons,aura:dto.aura};
  }
  function mount(root,{mode=()=>null,cloud=globalThis.Go2Cloud,status,transfer,online=()=>globalThis.navigator?.onLine!==false,onCloseLock=()=>{}}={}){
    root.innerHTML=`
      <div class="exchange-head"><span class="exchange-seal" aria-hidden="true"><i></i><b>◈</b></span><div><small>РАКУШКИ · РАТУША</small><strong>Обмен дублонов</strong><span>10 ◈ = 1 AURA</span></div></div>
      <div class="exchange-balances">
        <div><small>Дублоны · кампания</small><strong data-doubloons>—</strong><span>баланс облачного сейва</span></div>
        <div><small>Счёт BLUE</small><strong data-aura>—</strong><span>общий баланс AURA</span></div>
      </div>
      <div class="exchange-set">
        <div class="exchange-totals"><small>Отдать</small><strong data-spent>10 ◈</strong><span aria-hidden="true">→</span><strong data-received>1 AURA</strong></div>
        <div class="exchange-qty" role="group" aria-label="Количество AURA">
          <button type="button" data-dec aria-label="Уменьшить количество">−</button>
          <output data-count>1</output>
          <button type="button" data-inc aria-label="Увеличить количество">+</button>
          <button type="button" data-max aria-label="Максимум за операцию">Макс.</button>
        </div>
      </div>
      <p class="exchange-status" role="status" aria-live="polite"></p>
      <div class="exchange-actions"><button type="button" data-refresh>Проверить счёт</button><button type="button" data-confirm>Обменять</button></div>
      <small class="exchange-note">Дублоны списываются из облачного сохранения кампании одновременно с начислением AURA на счёт BLUE.</small>`;
    const q=s=>root.querySelector(s),out=s=>q('[data-'+s+']'),
      stateLine=q('.exchange-status'),confirm=out('confirm'),dec=out('dec'),inc=out('inc'),maxButton=out('max'),refreshButton=out('refresh');
    const fmt=n=>n.toLocaleString('ru-RU'),cap=s=>Math.min(MAX,Math.floor((s?.doubloons||0)/RATE));
    let live=true,epoch=0,owner=null,session=null,known=null,busy='',count=1,message='',uncertain=false,unsubscribe;
    const pendingCount=()=>{const n=cloud?.pendingExchange;return Number.isSafeInteger(n)&&n>0&&n<=MAX?n:0};
    const connected=()=>!!status&&!!transfer&&!!cloud?.subscribe&&!!session?.userId&&online()&&mode()==='campaign';
    const reachable=()=>connected()&&['ok','saving'].includes(session.state);
    const retryReady=()=>connected()&&(uncertain||pendingCount()>0)&&!['signedout','readonly','conflict','changed','account-changed'].includes(session.state);
    const available=()=>reachable()&&!!known&&!busy&&!uncertain&&!pendingCount();
    const canSubmit=()=>!busy&&(retryReady()||available()&&count<=cap(known));
    const canClose=()=>busy!=='exchange'&&!uncertain&&!pendingCount();
    function explain(){
      if(mode()!=='campaign')return 'Обмен доступен только в режиме кампании.';
      if(!status||!transfer||!cloud?.subscribe)return 'Сервис обмена пока не подключён.';
      if(!session||session.state==='loading')return 'Подключаем счёт BLUE…';
      if(!session.userId||session.state==='signedout')return 'Войди в профиль BLUE, чтобы проверить счёт.';
      if(busy==='exchange')return 'Подтверждаем обмен на сервере… Закрыть окно можно после ответа.';
      if(!online())return uncertain?'Нет сети. Итог предыдущей операции ещё не подтверждён.':'Для обмена требуется интернет. Баланс сейчас недоступен.';
      if(uncertain||pendingCount())return message||'У операции нет подтверждения. Повтори этот же обмен, чтобы проверить итог.';
      if(!reachable())return 'Обмен временно недоступен. Проверь подключение к BLUE.';
      if(busy==='status')return 'Проверяем баланс облачного сейва…';
      if(message)return message;
      if(!known)return 'Состояние счёта ещё не подтверждено.';
      if(known.doubloons<RATE)return 'Нет 10 дублонов для обмена.';
      return 'Доступен обмен по фиксированному курсу.';
    }
    function render(){
      if(!live)return;
      const limit=cap(known),enabled=available();
      if(!uncertain&&!busy)count=Math.min(count,Math.max(1,limit));
      out('doubloons').textContent=known?fmt(known.doubloons):'—';
      out('aura').textContent=known?fmt(known.aura):'—';
      out('count').textContent=fmt(count);
      out('spent').textContent=fmt(count*RATE)+' ◈';
      out('received').textContent=fmt(count)+' AURA';
      dec.disabled=!(enabled&&count>1);inc.disabled=!(enabled&&count<limit);
      maxButton.disabled=!(enabled&&limit>count);
      confirm.disabled=!canSubmit();
      confirm.textContent=busy==='exchange'?'Обмениваем…':uncertain||pendingCount()?'Повторить обмен':'Обменять';
      refreshButton.disabled=!reachable()||!!busy||uncertain||!!pendingCount();
      stateLine.textContent=explain();onCloseLock(!canClose());
    }
    async function refresh(){
      if(!live||!reachable()||busy||uncertain||pendingCount())return;
      const token=++epoch,id=owner;busy='status';known=null;message='';render();
      try{
        const dto=await status();
        if(live&&token===epoch&&id===owner){known=dto?.mode==='campaign'?balance(dto):null;if(!known)message='Облачный сейв не готов для обмена.'}
      }catch{if(live&&token===epoch&&id===owner)message='Не удалось проверить баланс. Обмен пока недоступен.'}
      finally{if(live&&token===epoch&&id===owner){busy='';render()}}
    }
    function onCloud(s){
      if(!live)return;
      const id=s?.userId||null,old=owner,oldReady=reachable();session=s;
      if(id!==old){++epoch;owner=id;known=null;busy='';count=1;message='';uncertain=false}
      const pending=pendingCount();
      // The transport preserves its account-bound request across a lost ACK.
      // Never generate a new debit for the same unresolved operation.
      if(!busy&&id&&pending){count=pending;uncertain=true;message='У прошлого обмена нет подтверждения. Повтори его, чтобы проверить операцию.'}
      else if(!busy&&id&&uncertain&&!pending&&reachable()){
        // The outer cloud gate can reconcile the receipt through its Retry
        // button. Do not retain a stale retry action after that identical
        // request has completed, which would otherwise send a new debit.
        uncertain=false;known=null;void refresh();return;
      }
      if(!reachable()){
        // Keep only the last confirmed figures during an unresolved receipt,
        // never infer the debit. Other disconnected states show no fallback.
        if(!uncertain&&busy!=='exchange')known=null;
        if(busy==='status'){++epoch;busy=''}
        render();return;
      }
      if((!oldReady||id!==old)&&!busy&&!uncertain&&!pending)void refresh();else render();
    }
    async function exchange(){
      if(!live||!canSubmit())return;
      const n=pendingCount()||count,token=++epoch,id=owner;count=n;busy='exchange';message='';render();
      try{
        // transfer() resolves only after the save mirror and live journal
        // adopt the canonical receipt; it never exposes an optimistic result.
        const dto=await transfer(n),result=balance(dto);
        if(!live||token!==epoch||id!==owner)return;
        uncertain=!!pendingCount();
        if(dto?.ok!==true){
          if(dto?.status==='conflict'||dto?.transactionApplied){known=null;message=dto.transactionApplied?'Обмен уже подтверждён сервером, но сейв изменился. Загрузи облачную копию заново.':'Сейв изменился на другом устройстве. Загрузи облачную копию заново.';return}
          if(uncertain){message='Сервер не подтвердил итог. Повтори этот же обмен, чтобы проверить операцию.';return}
          known=null;message='Не удалось выполнить обмен. Проверь счёт и соединение.';return;
        }
        if(['not_campaign','invalid_save'].includes(dto.status)){known=null;message='Текущая кампания недоступна для обмена. Проверь облачный сейв.';return}
        if(!result||!['applied','insufficient','limit','conflict'].includes(dto.status)){
          if(!uncertain)known=null;
          message=uncertain?'Сервер не подтвердил итог. Повтори этот же обмен.':'Сервер не подтвердил операцию. Сначала проверь счёт.';return
        }
        known=result;
        if(dto.status==='applied'){
          if(dto.delta!==n||dto.spent!==n*RATE||uncertain){known=null;message='Статус обмена не подтверждён. Проверь счёт.';return}
          message='Подтверждено: −'+fmt(dto.spent)+' ◈ · +'+fmt(dto.delta)+' AURA';
        }else if(dto.status==='limit')message='Лимит обмена достигнут. Попробуй позже.';
        else if(dto.status==='insufficient')message='Недостаточно дублонов. Облачный баланс обновлён.';
        else if(dto.status==='conflict'){known=null;message='Сейв изменился на другом устройстве. Загрузи облачную копию заново.'}
        else {known=null;message='Текущая кампания недоступна для обмена. Проверь облачный сейв.'}
      }catch{
        if(live&&token===epoch&&id===owner){
          // A failure before transmission need not trap the player. A sent
          // operation may already have committed: keep the amount locked.
          uncertain=!!pendingCount();
          message=uncertain?'Сервер не подтвердил итог. Повтори этот же обмен, чтобы проверить операцию.':'Не удалось выполнить обмен. Проверь счёт и соединение.';
          if(!uncertain)known=null;
        }
      }finally{if(live&&token===epoch&&id===owner){busy='';render()}}
    }
    dec.onclick=()=>{if(available()&&count>1){--count;render()}};
    inc.onclick=()=>{if(available()&&count<cap(known)){++count;render()}};
    maxButton.onclick=()=>{if(available()){count=Math.max(1,cap(known));render()}};
    refreshButton.onclick=refresh;confirm.onclick=exchange;
    const network=()=>render();
    globalThis.addEventListener?.('online',network);globalThis.addEventListener?.('offline',network);
    render();if(cloud?.subscribe)unsubscribe=cloud.subscribe(onCloud);
    return {canClose,dispose(){live=false;++epoch;if(typeof unsubscribe==='function')unsubscribe();globalThis.removeEventListener?.('online',network);globalThis.removeEventListener?.('offline',network);onCloseLock(false)}};
  }
  return {RATE,MAX,near,balance,mount};
})();
