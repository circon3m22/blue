'use strict';

(() => {
  const games = ['knopik-tap','knopik-go','irbis-game','ottisk','blue-game'];
  const date = new Intl.DateTimeFormat('ru-RU', {dateStyle:'medium'});
  const icons = {
    locked:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>',
    earned:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3h10v4a5 5 0 0 1-10 0zm0 2H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4m-4 1v6m-5 3h10m-9 0v-3h8v3"/></svg>'
  };
  function element(tag,className,text){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(text)node.textContent=text;
    return node;
  }
  function awardItem(award){
    const item=element('li','one-award');
    item.toggleAttribute('data-earned',award.earned);
    item.setAttribute('aria-label',award.title+(award.earned?' · Открыто':' · Не открыто'));
    if(award.at)item.title='Открыто · '+date.format(award.at);
    const mark=element('span','one-mark');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML=award.earned?icons.earned:icons.locked;
    const body=element('div');
    body.append(element('strong',null,award.title),element('small',null,award.description));
    item.append(mark,body);
    return item;
  }
  function mount(panel,{client,owner,ready,signIn}){
    const $=name=>panel.querySelector('[data-one-'+name+']');
    const filter=$('filter'),list=$('list'),listeners=new AbortController();
    const opts={signal:listeners.signal};
    let storage;
    try{storage=window.localStorage}catch{}
    let account,sync,debounce,epoch=0;
    filter.replaceChildren(new Option('Все игры',''),...games.map(id=>new Option(BlueOne.games[id].name,id)));
    function note(message=''){
      $('note').textContent=message;
      $('note').hidden=!message;
    }
    function draw(records={}){
      $('head').hidden=list.hidden=!account;
      $('guest').hidden=Boolean(account)||!ready();
      if(!account){
        $('total').textContent='';
        list.replaceChildren();
        return;
      }
      const nodes=[];
      let totalOpen=0,totalAwards=0;
      for(const id of games){
        const game=BlueOne.games[id];
        const awards=BlueOne.earned(id,BlueOne.accountStorage(storage,account,id)).map(award=>{
          const key=id+'/'+award.id;
          return Object.hasOwn(records,key)?{...award,earned:true,at:records[key]??award.at}:award;
        });
        const count=awards.filter(award=>award.earned).length;
        totalOpen+=count;totalAwards+=awards.length;
        if(filter.value&&filter.value!==id)continue;
        const section=element('section');
        const title=element('h3');
        const image=element('img');image.src='assets/library/'+id+'.webp';image.alt='';image.loading='lazy';
        title.append(image,element('span',null,game.name),element('small',null,count+' / '+awards.length));
        const items=element('ul','one-awards');
        items.append(...awards.map(awardItem));
        section.append(title,items);nodes.push(section);
      }
      $('total').textContent=totalOpen+' / '+totalAwards;
      list.replaceChildren(...nodes);
    }
    async function refresh(){
      if(listeners.signal.aborted)return;
      const next=owner(),turn=++epoch;
      if(next!==account){
        sync?.stop();account=next;
        sync=BlueOneCloud.create({account,storage,client,isCurrent:()=>!listeners.signal.aborted&&owner()===next});
      }
      draw(sync?.snapshot());
      if(!account){note(ready()?'':'Проверяем профиль…');return}
      if(!navigator.onLine){note('Без сети. Показаны ачивки с этого устройства.');return}
      note();
      const result=await sync?.flush({pull:true});
      if(turn!==epoch||owner()!==next||listeners.signal.aborted)return;
      note(result?.ok?'':'Не удалось синхронизировать ачивки.');
      draw(result?.records);
    }
    function schedule(){clearTimeout(debounce);debounce=setTimeout(refresh,150)}
    filter.addEventListener('change',()=>{list.scrollTop=0;draw(sync?.snapshot())},opts);
    $('login').addEventListener('click',signIn,opts);
    addEventListener('storage',event=>{
      if(!event.key||event.key.startsWith('blue:save:')||event.key.startsWith(BlueOneCloud.prefix)||
          event.key===window.BLUE_AUTH?.storageKey||/^knopik-(?:go|tap):save:/.test(event.key))schedule();
    },opts);
    addEventListener('online',schedule,opts);
    addEventListener('offline',schedule,opts);
    addEventListener('pageshow',schedule,opts);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()},opts);
    void refresh();
    return {refresh,destroy(){
      listeners.abort();clearTimeout(debounce);sync?.stop();
      list.replaceChildren();list.hidden=$('head').hidden=$('guest').hidden=true;note();
    }};
  }
  window.BlueOneView=Object.freeze({mount});
})();
