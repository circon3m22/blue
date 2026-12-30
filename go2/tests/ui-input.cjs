const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
test('native UI keys distinguish a button and canvas',()=>{
 const UI=vm.runInNewContext(src('ui-input.js')+';Go2UI');
 const button={target:{closest:()=>true},key:'Enter',code:'Enter'},canvas={target:{closest:()=>false},key:' ',code:'Space'};
 assert.equal(UI.nativeKey(button),true);assert.equal(UI.nativeKey(canvas),false);assert.equal(UI.nativeKey({...canvas,key:'Tab',code:'Tab'}),true);
 const help=Array.from(UI.desktop,e=>e.join(' ')).join(' ');
 for(const binding of ['1–8','Перезарядка X','Перекат Q','ЛКМ · J','Граната G','Действие · поднять / использовать / нести E','Тихий шаг V','Рюкзак R · I','Карта M'])assert.ok(help.includes(binding),binding);
 assert.ok(UI.touch.some(e=>e[0]==='Перекат'&&e[1].includes('кнопка')));
});
test('journal facts, objectives and radio survive reload without duplicates',()=>{
 const data={};const localStorage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v};
 const boot=()=>vm.runInNewContext(src('story-journal.js')+';StoryJournal',{localStorage});
 let j=boot();assert.equal(j.record({id:'s',title:'Шторм',text:'Причина',type:'clue'}),true);assert.equal(j.record({id:'s',title:'Шторм',text:'Причина',type:'clue'}),false);
 assert.equal(j.task({id:'t',title:'Задание',text:'Найти маяк'}),true);assert.equal(j.task({id:'t',title:'Задание',text:'Войти в маяк'}),true);assert.equal(j.complete('t'),true);assert.equal(j.complete('t'),false);
 j.recordRadio('Кнопик','На пути');j.recordRadio('Кнопик','На пути');j=boot();assert.equal(j.entries.length,3);assert.equal(j.entries.find(e=>e.id==='t').done,true);assert.equal(j.entries.find(e=>e.id==='t').text,'Войти в маяк');
 for(let x=0;x<130;x++)j.recordRadio('Кнопик','Реплика '+x);assert.equal(j.entries.filter(e=>e.type==='radio').length,100);assert.ok(j.entries.some(e=>e.id==='s'));
});

test('mode/import navigation always reloads the same document, preserves recovery identity, and warns about all save branches',()=>{
 const code=src('campaign.js');
 const route=code.match(/  function route\(target\)\{[\s\S]*?\n  \}/)[0];
 const reload=code.match(/  function navigateReload\(target\)\{[\s\S]*?\n  \}/)[0];
 function go(href,target){const calls=[];const location={href,reload(){calls.push('reload')},assign(url){calls.push('assign:'+url)}};vm.runInNewContext(route+'\n'+reload+';navigateReload(target)',{URL,location,target,history:{replaceState(s,t,url){calls.push('replace:'+url)}}});return calls;}
 const base='https://blue.example/go2/?v=release&go2.r=R3&go2.retry=123';
 assert.deepEqual(go(base+'#beach','./'),['replace:/go2/?v=release&go2.r=R3&go2.retry=123','reload']);
 assert.deepEqual(go(base,'./'),['replace:/go2/?v=release&go2.r=R3&go2.retry=123','reload']);
 assert.deepEqual(go(base+'#beach','./winter.html#intro:approach'),['assign:https://blue.example/go2/winter.html?v=release&go2.r=R3&go2.retry=123#intro:approach']);
 assert.equal((code.match(/navigateReload\('.\/'\)/g)||[]).length,3);
 assert.match(code,/Импорт заменяет прогресс всех режимов/);assert.match(code,/Будет заменён весь прогресс KNOPIK GO2 во всех трёх режимах/);
 assert.match(code,/Рекомендуем сначала скачать текущий сейв/);
});

test('loading a slot rehydrates journal before next record, without rewriting later discoveries',()=>{
 const data={};const localStorage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v};
 const j=vm.runInNewContext(src('story-journal.js')+';StoryJournal',{localStorage});
 j.record({id:'earlier',title:'До',text:'Ранняя улика'});const old=data['go2.storyjournal.1'];
 j.record({id:'future',title:'После',text:'Поздняя улика'});assert.equal(j.entries.length,2);
 localStorage.setItem('go2.storyjournal.1',old);j.reload();assert.equal(j.entries.length,1);
 j.record({id:'new',title:'Новая',text:'Новый путь'});
 const copy=JSON.parse(data['go2.storyjournal.1']);assert.deepEqual(copy.entries.map(e=>e.id),['earlier','new']);
});

test('camp HUD warning is active only during an ongoing alarm; historical wave flags never obscure liberation',()=>{
 const UI=vm.runInNewContext(src('ui-input.js')+';Go2UI');const camp={name:'Лагерь',guardsRemaining:0,buildingsRemaining:0,buildingsTotal:8,prisonersFreed:3,prisonersTotal:3,reinforcements:1,airRaid:true};
 for(const state of [{stage:'cleared',cleared:true,alarm:true},{stage:'abandoned',cleared:false,alarm:true},{stage:'idle',cleared:false,alarm:false}]){
  const view=UI.campView({...camp,...state});assert.doesNotMatch(view.info,/Подкрепление|Воздушная атака/);assert.doesNotMatch(view.title,/ТРЕВОГА/);assert.match(view.info,/Постройки 0\/8 · Пленные 3\/3/);
  if(state.stage==='cleared'){assert.match(view.title,/ОСВОБОЖДЁН/);assert.match(view.goal,/навсегда/)}
  if(state.stage==='abandoned'){assert.match(view.title,/ПОКИНУТ/);assert.match(view.goal,/Вернитесь/)}
 }
 const active=UI.campView({...camp,stage:'alarm',alarm:true,guardsRemaining:2});assert.match(active.title,/ТРЕВОГА/);assert.match(active.info,/Подкрепление!/);assert.match(active.info,/Воздушная атака!/);
});
