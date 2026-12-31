const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
test('native UI keys distinguish a button and canvas',()=>{
 const UI=vm.runInNewContext(src('ui-input.js')+';Go2UI');
 const button={target:{closest:()=>true},key:'Enter',code:'Enter'},canvas={target:{closest:()=>false},key:' ',code:'Space'};
 assert.equal(UI.nativeKey(button),true);assert.equal(UI.nativeKey(canvas),false);assert.equal(UI.nativeKey({...canvas,key:'Tab',code:'Tab'}),true);
 const help=Array.from(UI.desktop,e=>e.join(' ')).join(' ');
 for(const binding of ['1–8','Перезарядка X','Перекат Q','ЛКМ · J','Граната G','Действие · поднять / использовать / нести E','Тихий шаг Ctrl (удерживать)','Рюкзак R · I','Карта M'])assert.ok(help.includes(binding),binding);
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

test('raid card stays centered when clear and shifts beside context actions rather than down through gameplay',()=>{
 const UI=vm.runInNewContext(src('ui-input.js')+';Go2UI');
 const rect=(left,top,width,height)=>({left,right:left+width,top,bottom:top+height,height});
 const box=rect(173.5,13,320,122),vitals=rect(7,10,241,38),header=rect(565,7,95,44),
   tool=rect(530,66,125,48),action=rect(478,112,177,44);
 const plain=UI.raidPosition(box,[header,tool],667);
 assert.equal(plain.left,box.left);assert.equal(plain.top,box.top);
 const crowded=[vitals,header,tool,action];
 const r=UI.raidPosition(box,crowded,667);
 assert.ok(r.top<95,r);assert.ok(r.left+320<=action.left-4,r);
 for(const q of crowded)assert.ok(r.left>=q.right+4||r.left+320<=q.left-4||r.top>=q.bottom+4||r.top+box.height<=q.top-4,r);
 const errors=[...crowded,rect(175,4,320,45),rect(185,61,300,18)];
 const withWarnings=UI.raidPosition(box,errors,667);
 for(const q of errors)assert.ok(withWarnings.left>=q.right+4||withWarnings.left+320<=q.left-4||withWarnings.top>=q.bottom+4||withWarnings.top+box.height<=q.top-4,withWarnings);
});

test('short screens keep a single raid card within view even with critical warnings',()=>{
 const UI=vm.runInNewContext(src('ui-input.js')+';Go2UI');
 const rect=(left,top,width,height)=>({left,right:left+width,top,bottom:top+height,height});
 const box=rect(165,13,239,125);
 const blocks=[rect(0,0,568,84),rect(0,210,568,52)];
 const p=UI.raidPosition(box,blocks,568,4,262);
 assert.ok(p.maxHeight>40,'must retain a useful single scrollable card');
 assert.ok(p.top>=88&&p.top+p.maxHeight<=206,p);
});
test('quiet movement lasts until both Ctrl keys are released, including loss of focus',()=>{
 const html=src('index.html'),listeners={},bind=(name,fn)=>listeners[name]=fn;
 const state={quiet:false},quietButton={hidden:false},qt={paused:false};
 vm.runInNewContext(html.slice(html.indexOf('    function releaseQuiet('),html.indexOf('    function quietToggle(')),{
   qt,quietButton,quietKeys:new Set(),addEventListener:bind,document:{addEventListener:bind},
   W:true,w:{},landing:null,helm:{},keep:{},LastLight:{},KordaTitle:{},Go2UI:{nativeKey:()=>false,modal:()=>false},
   FieldStealth:{setCrouch:v=>state.quiet=v}
 });
 const press=(code,repeat=false)=>listeners.keydown({code,repeat,ctrlKey:true});
 const release=code=>listeners.keyup({type:'keyup',code});
 press('ControlLeft');press('ControlLeft',true);press('ControlRight');release('ControlLeft');release('KeyW');
 assert.equal(state.quiet,true);release('ControlRight');assert.equal(state.quiet,false);
 press('ControlRight');listeners.blur({type:'blur'});assert.equal(state.quiet,false);
 press('ControlLeft');listeners.visibilitychange({type:'visibilitychange'});assert.equal(state.quiet,false);
 quietButton.hidden=true;press('ControlLeft');assert.equal(state.quiet,false);
 quietButton.hidden=false;qt.paused=true;press('ControlLeft');assert.equal(state.quiet,false);
});
test('existing journal entries refer to Katrol without losing completion or duplicating radio calls',()=>{
 const data={};const localStorage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v};
 const boot=()=>vm.runInNewContext(src('story-journal.js')+';StoryJournal',{localStorage});
 const old=boot();old.recordRadio('Рыжик','Приём.');old.task({id:'forest',title:'Стан',text:'Освободить Рыжика'});old.complete('forest');
 const current=boot();assert.equal(current.entries[0].title,'Катрол');
 assert.equal(current.recordRadio('Катрол','Приём.'),false);
 assert.equal(current.entries[1].text,'Освободить Катрола');assert.equal(current.entries[1].done,true);
});
