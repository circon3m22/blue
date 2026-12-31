// Download is opt-in. The dedicated scope never alters the launcher or saves.
const Go2Offline=(()=>{
  const sw=navigator.serviceWorker,scope=new URL('./',location.href).href;
  let status={state:sw?'idle':'unavailable',message:sw?'Скачайте ресурсы для более быстрого запуска. Для игры и сохранений нужен интернет.':'Офлайн-установка недоступна в этом браузере.'},job,rows;
  const own=r=>r?.scope===scope&&[r.active,r.waiting,r.installing].some(w=>w?.scriptURL.endsWith('/offline-sw.js'));
  const mb=n=>(n/1048576).toFixed(1)+' МБ';
  function update(data){status={...status,...data};window.dispatchEvent(new CustomEvent('go2offlinechange',{detail:{...status}}));paint();}
  function paint(){
    if(!rows?.isConnected)return;
    const button=rows.querySelector('button'),note=rows.querySelector('small');
    button.disabled=['unavailable','downloading'].includes(status.state);
    button.textContent=status.state==='ready'?'Проверить обновления ресурсов':status.state==='waiting'?'Пакет ресурсов загружен':status.state==='error'?'Повторить загрузку':'Скачать ресурсы игры';
    note.textContent=status.state==='downloading'&&status.total?`Загрузка ${status.done||0}/${status.total} · ${mb(status.loadedBytes||0)} / ${mb(status.bytes||0)}`:status.message||'';
  }
  function inspect(worker,type='GO2_OFFLINE_STATUS',ms=5000){return new Promise(resolve=>{
    if(!worker)return resolve(null);const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null)},ms);
    channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)};
    try{worker.postMessage({type},[channel.port2]);}catch{clearTimeout(timer);resolve(null)}
  });}
  async function check(){if(!sw)return;try{const registration=await sw.getRegistration(scope);if(!own(registration))return;
    const worker=registration.active||registration.waiting;if(!worker)return;
    const result=await inspect(worker);if(result?.state==='ready')update({...result,state:registration.waiting?'waiting':'ready',message:registration.waiting?'Новая копия загружена. Закройте другие вкладки игры и откройте её снова.':'Ресурсы готовы. Для игры требуется подключение к BLUE.'});else if(result)update(result);
  }catch{}}
  async function install(){
    if(!sw)return {ok:false,message:status.message};if(job)return job;
    job=(async()=>{
      update({state:'downloading',done:0,message:'Готовим офлайн-копию…'});
      try{
        const registration=await sw.register('./offline-sw.js',{scope:'./',updateViaCache:'none'});
        if(!own(registration))throw Error('Отдельный пакет GO2 не зарегистрирован.');
        if(registration.active&&!registration.installing&&!registration.waiting)try{await registration.update()}catch{}
        const deadline=Date.now()+240000;
        while(Date.now()<deadline){
          if(status.state==='error')throw Error(status.message);
          const worker=registration.active||registration.waiting;
          if(worker&&!registration.installing){const result=await inspect(registration.waiting||worker);if(result?.state==='ready'){
            update({...result,state:registration.waiting?'waiting':'ready',message:registration.waiting?'Копия загружена. Закройте другие вкладки GO2 и откройте игру снова.':'Ресурсы готовы. Для игры требуется подключение к BLUE.'});return {ok:true,message:status.message};
          }if(result?.state==='error'){if(!registration.waiting&&registration.active){const repaired=await inspect(registration.active,'GO2_OFFLINE_REPAIR',240000);if(repaired?.state==='ready'){update({...repaired,message:'Офлайн-копия восстановлена.'});return {ok:true,message:status.message};}throw Error(repaired?.message||result.message);}throw Error(result.message);}}
          await new Promise(resolve=>setTimeout(resolve,500));
        }
        throw Error('Загрузка заняла слишком много времени. Проверьте сеть и повторите.');
      }catch(error){update({state:'error',message:'Не удалось загрузить офлайн-копию. '+String(error.message||error)});return {ok:false,message:status.message};}
      finally{job=null;}
    })();return job;
  }
  sw?.addEventListener('message',e=>{if(e.data?.type==='GO2_OFFLINE_PROGRESS')update(e.data);});
  function mount(){const target=document.querySelector('#goSettings #prefs-general .rows');if(!target||target.querySelector('.go2OfflinePack'))return;
    rows=document.createElement('div');rows.className='go2OfflinePack';rows.innerHTML='<button class="option"><span>Скачать ресурсы игры</span><output>↓</output></button><small role="status"></small>';
    rows.querySelector('button').onclick=()=>install();target.append(rows);paint();}
  function observe(){new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});mount();check();}
  if(document.body)observe();else document.addEventListener('DOMContentLoaded',observe,{once:true});
  return {install,check,get status(){return {...status};}};
})();
