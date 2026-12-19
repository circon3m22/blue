const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.resolve(__dirname,'../launcher/index.html'),'utf8');
const clip=(first,last)=>html.slice(html.indexOf(first),html.indexOf(last,html.indexOf(first)));

function fixture(){
  const nodes=new Map(),route=[],profileRows=new Map();
  const element=()=>({children:[],style:{setProperty(){}},append(...nodes){this.children.push(...nodes)},
    setAttribute(){},addEventListener(){},toggleAttribute(name,set){this[name]=set}});
  const q=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
  const G=[{id:'one',n:'One',m:'O',art:'one.webp'},{id:'two',n:'Two',m:'T'},{id:'three',n:'Three',m:'H'}];
  const installed=new Set(['two']),updates=new Set(['two']),profileChecked=new Set(['one','two','three']);
  const builds={one:{},two:{},three:{}};
  const context={document:{createElement:element},q,G,user:{id:'only-user'},installed,updates,profileChecked,builds,profileRows,
    artworkPath:g=>'assets/library/'+g.art,damagedPacks:new Set(),partialPacks:new Set(),hasAccess:id=>id!=='three',playedMs:id=>id==='two'?7200001:0,playedLabel:ms=>Math.floor(ms/60000)+' мин',
    closeDrawer:()=>route.push('close'),go:i=>route.push(i),openDetail:options=>route.push('details',options?.transferFocus)};
  vm.createContext(context);
  vm.runInContext(clip('function profileOpenGame(index){','function show(first){'),context);
  return {q,route,profileRows,updates,context,render:()=>vm.runInContext('renderProfileLibrary()',context)};
}
test('profile shows verified device installs, update and access separately, without losing row focus',()=>{
  const f=fixture();f.render();
  assert.equal(f.q('#profile-time-total').textContent,'120 мин');
  assert.equal(f.q('#profile-installed').textContent,'1 / 3');
  assert.equal(f.profileRows.get('one').status.textContent,'Не установлено');
  assert.equal(f.profileRows.get('two').status.textContent,'Есть обновление');
  assert.equal(f.profileRows.get('three').status.textContent,'Закрытый доступ');
  const same=f.profileRows.get('two').button;
  f.updates.clear();f.render();
  assert.equal(f.profileRows.get('two').button,same);
  assert.equal(f.profileRows.get('two').status.textContent,'Установлено');
  assert.equal(f.q('#playtime-profile').children.length,3);
  same.onclick();assert.deepEqual(f.route,['close',1,'details',true]);
});

test('a guest sees no promotional pass or fabricated progress',()=>{
  assert.doesNotMatch(html,/BLUE PASS|blue-pass\.webp/);
  const f=fixture();f.context.user=null;f.render();
  assert.equal(f.profileRows.size,0);
  assert.match(html,/id="account-profile" hidden/);
  assert.match(html,/id="profile-aura-total">—/);
});

test('profile reuses the game cover without repeating the accessible name',()=>{
  const f=fixture();f.render();
  const mark=f.profileRows.get('one').button.children[0];
  const icon=mark.children[0];
  assert.equal(icon.src,'assets/library/one.webp');
  assert.equal(icon.alt,'');
  assert.equal(icon.loading,'lazy');
  assert.equal(mark.textContent,'O');
  assert.equal(f.profileRows.get('two').button.children[0].children.length,0);
});

test('settings and profile use the same header button surface',()=>{
  assert.match(html,/<button class="ib" id="bSet"/);
  assert.match(html,/<button class="ib" id="bAcc"/);
});

function detailFocusFixture(){
  const controls=new Map(),frames=[],timers=[];
  const node=()=>({hidden:false,inert:false,style:{setProperty(){}},setAttribute(){},toggleAttribute(){},
    focus(){document.activeElement=this;}});
  const document={body:node(),activeElement:null};
  const q=id=>{if(!controls.has(id))controls.set(id,node());return controls.get(id);};
  const detail=q('#detail'), profile=q('#bAcc'), primary=q('#play'), tile=q('#tile');
  detail.inert=true; document.activeElement=profile;
  const classes=new Set();
  const ctx=vm.createContext({q,detail,document,i:0,tiles:[tile],root:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}},
    G:[{id:'one',n:'Test'}],builds:{one:{version:'0.0.1'}},setArtwork(){},unmountOne(){},renderPlaytime(){},resetPlay(){},
    syncFocus(){detail.inert=!classes.has('detail-open');if(detail.inert&&document.activeElement===primary)document.activeElement=document.body;},
    primaryDetailAction:()=>primary,calm:false,requestAnimationFrame:fn=>frames.push(fn),setTimeout:fn=>timers.push(fn)});
  vm.runInContext('let detailFocus,detailPlayEpoch=0;'+clip('function openDetail(','function refreshLibrary()'),ctx);
  return {document,profile,primary,tile,frames,timers,run:code=>vm.runInContext(code,ctx)};
}

test('keyboard profile shortcuts focus the card, and leaving restores the profile trigger',()=>{
  const f=detailFocusFixture();
  f.run('openDetail({transferFocus:true})');
  assert.equal(f.document.activeElement,f.primary);
  f.run('closeDetail()');
  f.frames.forEach(fn=>fn());f.timers.forEach(fn=>fn());
  assert.equal(f.document.activeElement,f.profile);
});

test('focus retries never undo an intentional return to the profile trigger',()=>{
  const f=detailFocusFixture();
  f.run('openDetail({transferFocus:true})');
  assert.equal(f.document.activeElement,f.primary);
  f.profile.focus();
  f.frames.forEach(fn=>fn());f.timers.forEach(fn=>fn());
  assert.equal(f.document.activeElement,f.profile);
});

test('a delayed focus from a prior card cannot steal a choice on a newer card',()=>{
  const f=detailFocusFixture();
  let attempts=0;
  f.primary.focus=()=>{attempts++;}; // Initial attempt was blocked by the visibility transition.
  f.run('openDetail({transferFocus:true});closeDetail();openDetail()');
  f.frames.forEach(fn=>fn());f.timers.forEach(fn=>fn());
  assert.equal(attempts,1);
  assert.equal(f.document.activeElement,f.profile);
});
