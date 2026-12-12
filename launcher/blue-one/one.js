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
  function mount(panel,{client,owner,ready,signIn}){
    const $=name=>panel.querySelector('[data-one-'+name+']');
    const list=$('list'),nav=$('games'),view=$('view');
    const listeners=new AbortController(),opts={signal:listeners.signal};
    let storage;
    try{storage=window.localStorage}catch{}
    let account,sync,debounce,epoch=0,selected='',entries=[],preview;
    function note(message=''){
      $('note').textContent=message;
      $('note').hidden=!message;
    }
    const art=award=>{
      if(!award.earned){
        const lock=element('span','one-unrevealed');
        lock.setAttribute('aria-hidden','true');
        lock.innerHTML=icons.locked;
        return lock;
      }
      const img=element('img');
      img.alt='';
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(BlueOneArt[award.key]);
      return img;
    };
    function inspect(award){
      preview=award.key;
      $('preview').replaceChildren(art(award));
      $('game').textContent=BlueOne.games[award.game].name;
      panel.querySelector('#award-name').textContent=award.title;
      $('description').textContent=award.description;
      $('status').textContent=!account?'Войдите, чтобы увидеть прогресс':award.earned?
        ('Открыто'+(award.at?' · '+date.format(award.at):'')):'Пока не открыто';
      if(!view.open){
        view.showModal();
        window.BlueSounds?.play(award.earned?'award':'open');
      }
    }
    const buttons=()=>Array.from(list.querySelectorAll('button'));
    function show(){
      const previous=document.activeElement?.dataset.award;
      for(const b of nav.children)b.setAttribute('aria-pressed',String(selected===b.dataset.game));
      const rows=entries.filter(a=>!selected||a.game===selected).map(a=>{
        const item=element('li'),button=element('button','one-card');
        button.type='button';button.dataset.award=a.key;
        button.toggleAttribute('data-earned',Boolean(a.earned));
        const name=BlueOne.games[a.game].name;
        button.setAttribute('aria-label',[name,a.title,a.description,...(account?[a.earned?'Открыто':'Не открыто']:[])].join('. '));
        const mark=element('span','one-mark'),badge=element('i');
        mark.setAttribute('aria-hidden','true');
        badge.innerHTML=icons.earned;
        mark.append(art(a));
        if(a.earned)mark.append(badge);
        button.append(mark,element('strong',null,a.title),element('small',null,selected?a.description:name));
        button.onclick=()=>inspect(a);
        item.append(button);return item;
      });
      list.replaceChildren(...rows);
      if(previous)buttons().find(b=>b.dataset.award===previous)?.focus({preventScroll:true});
      if(view.open){
        const current=entries.find(a=>a.key===preview);
        if(current)inspect(current);else view.close();
      }
    }
    for(const id of ['',...games]){
      const filter=element('button','one-filter');
      filter.type='button';filter.dataset.game=id;
      filter.append(element('span',null,id?BlueOne.games[id].name:'Все игры'),element('small'));
      filter.onclick=()=>{
        selected=id;
        show();list.scrollTop=0;
        filter.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      };
      nav.append(filter);
    }
    function draw(records={}){
      $('head').hidden=list.hidden=false;
      $('total').hidden=!account;
      $('guest').hidden=Boolean(account)||!ready();
      if(!account)records={};
      const next=games.flatMap(game=>{
        const awards=account?BlueOne.earned(game,BlueOne.accountStorage(storage,account,game)):BlueOne.games[game].awards;
        return awards.map(a=>{
          const key=game+'/'+a.id;
          const state=Object.hasOwn(records,key)?{earned:true,at:records[key]??a.at}:{};
          return {...a,game,key,...state};
        });
      });
      const n=next.filter(a=>a.earned).length;
      $('count').textContent=n+' / '+next.length;
      $('meter').max=next.length;$('meter').value=n;
      for(const filter of nav.children){
        const id=filter.dataset.game;
        const items=next.filter(a=>!id||id===a.game);
        filter.lastChild.textContent=account?items.filter(a=>a.earned).length+' / '+items.length:String(items.length);
      }
      if(next.some((a,i)=>!entries[i]||a.earned!==entries[i].earned||a.at!==entries[i].at)){
        entries=next;show();
      }
    }
    function dismiss(){
      if(!view.open)return false;
      view.close();return true;
    }
    $('close').onclick=dismiss;
    view.onclick=e=>{if(e.target===view)dismiss();};
    view.onclose=()=>{
      if(view.open)return;
      window.BlueSounds?.play('back');
      $('preview').replaceChildren();
      buttons().find(b=>b.dataset.award===preview)?.focus({preventScroll:true});
      preview=null;
    };
    function move(dx,dy){
      const active=document.activeElement;
      const navItems=Array.from(nav.children),filters=navItems.indexOf(active);
      const cards=buttons(),index=cards.indexOf(active);
      if(view.open){
        const n=cards.findIndex(b=>b.dataset.award===preview)+(dx||dy);
        if(cards[n]){cards[n].click();window.BlueSounds?.play('step');}
        return;
      }
      let next;
      if(filters>=0){
        const row=getComputedStyle(nav).flexDirection==='row';
        if(row?dy>0:dx>0)next=cards[0];
        else next=navItems[filters+(row?dx:dy)];
      }else if(index>=0){
        const columns=getComputedStyle(list).gridTemplateColumns.split(' ').length;
        if((dx<0&&index%columns===0)||(dy<0&&index<columns))next=nav.querySelector('[aria-pressed=true]');
        else next=cards[index+dy*columns+dx];
      }else next=nav.querySelector('[aria-pressed=true]');
      next?.focus();
    }
    panel.addEventListener('keydown',e=>{
      const direction={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(direction){e.preventDefault();move(...direction);}
      if(e.key==='Escape'&&view.open){e.preventDefault();e.stopPropagation();dismiss();}
    },opts);
    function activate(){
      if(dismiss())return;
      const focused=document.activeElement;
      if(focused?.matches('button')&&panel.contains(focused))focused.click();
      else nav.querySelector('[aria-pressed=true]')?.focus();
    }
    async function refresh(){
      if(listeners.signal.aborted)return;
      const next=owner(),turn=++epoch;
      if(next!==account){
        sync?.stop();account=next;entries=[];dismiss();
        sync=BlueOneCloud.create({account,storage,client,isCurrent:()=>!listeners.signal.aborted&&owner()===next});
      }
      draw(sync?.snapshot());
      if(!account){note(ready()?'':'Проверяем профиль…');return}
      if(!navigator.onLine){note('Без сети. Показаны сохранённые достижения.');return}
      note();
      const result=await sync?.flush({pull:true});
      if(turn!==epoch||owner()!==next||listeners.signal.aborted)return;
      note(result?.ok?'':'Не удалось синхронизировать достижения.');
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
    return {refresh,move,dismiss,activate,destroy(){
      view.onclose=null;dismiss();$('preview').replaceChildren();nav.replaceChildren();listeners.abort();clearTimeout(debounce);sync?.stop();
      list.replaceChildren();list.hidden=$('head').hidden=$('guest').hidden=true;note();
    }};
  }
  window.BlueOneView=Object.freeze({mount});
})();
