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
  function awardItem(award,id){
    const item=element('li','one-award');
    item.toggleAttribute('data-earned',Boolean(award.earned));
    item.setAttribute('aria-label',award.title+(award.earned?' · Открыто':' · Не открыто'));
    if(award.at)item.title='Открыто · '+date.format(award.at);
    const mark=element('span','one-mark');
    mark.setAttribute('aria-hidden','true');
    const art=element('img');art.alt='';art.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(BlueOneArt[id+'/'+award.id]);mark.append(art);
    const badge=element('i');badge.innerHTML=award.earned?icons.earned:icons.locked;mark.append(badge);
    const body=element('div');
    body.append(element('strong',null,award.title),element('small',null,award.description));
    item.append(mark,body);
    return item;
  }
  function mount(panel,{client,owner,ready,signIn}){
    const $=name=>panel.querySelector('[data-one-'+name+']');
    const list=$('list'),listeners=new AbortController();
    const opts={signal:listeners.signal};
    let storage;
    try{storage=window.localStorage}catch{}
    let account,sync,debounce,epoch=0;
    function note(message=''){
      $('note').textContent=message;
      $('note').hidden=!message;
    }
    function draw(records={}){
      $('head').hidden=list.hidden=false;
      $('total').hidden=!account;
      $('guest').hidden=Boolean(account)||!ready();
      if(!account)records={};
      const nodes=[];
      let totalOpen=0,totalAwards=0;
      for(const id of games){
        const game=BlueOne.games[id];
        const local=account?BlueOne.earned(id,BlueOne.accountStorage(storage,account,id)):game.awards;
        const awards=local.map(award=>{
          const key=id+'/'+award.id;
          return Object.hasOwn(records,key)?{...award,earned:true,at:records[key]??award.at}:award;
        });
        const count=awards.filter(award=>award.earned).length;
        totalOpen+=count;totalAwards+=awards.length;
        const section=element('section');
        const title=element('h3');

        title.append(element('span',null,game.name));
        if(account)title.append(element('small',null,count+' / '+awards.length));
        const items=element('ul','one-awards');
        items.append(...awards.map(a=>awardItem(a,id)));
        section.append(title,items);nodes.push(section);
      }
      $('total').textContent=account?totalOpen+' / '+totalAwards:'';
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
