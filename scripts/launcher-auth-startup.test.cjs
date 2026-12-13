const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const html=readFileSync(join(__dirname,'../launcher/index.html'),'utf8');
const flow=html.slice(html.indexOf('let authStartupPending='),html.indexOf('const requestedParams='));
assert(flow.includes('getSession'));
const tick=async()=>{await Promise.resolve();await Promise.resolve();};
function fixture({auth=true,gameId='knopik-go',url='https://test.example/blue/',inDetail=true}={}){
  const flags=new Set(inDetail?['detail-open']:[]), nodes=new Map(), timers=new Map(), results=[], requests=[], reloads=[], listeners=new Map();
  let timer=0, emit;
  const q=(id)=>{
    if(!nodes.has(id))nodes.set(id,{hidden:true,inert:id==='#drawer',textContent:'',focus(){}});
    return nodes.get(id);
  };
  const doc={addEventListener(){}};
  const location={href:url,reload:()=>reloads.push(location.href)};
  const history={state:{route:'retain'},replaceState(state,_title,url){
    assert.equal(state,this.state);
    location.href=String(url);
  }};
  const window=auth?{BluePlatform:{auth:{onAuthStateChange(cb){emit=cb},getSession(){
    return new Promise((resolve,reject)=>requests.push({resolve,reject}));
  }}}}:{};
  const sandbox=vm.createContext({
    q, window, BluePlatform:window.BluePlatform,document:doc,detail:{inert:!inDetail},
    showSession(session){results.push(session);sandbox.authReady=true},
    URL,location,history,authReady:false,i:0,G:[{id:gameId}],
    root:{classList:{contains:(k)=>flags.has(k),toggle:(k,on)=>on?flags.add(k):flags.delete(k)}},
    refreshLibrary(){},checkUpdates(){},renderPlaytime(){},primaryDetailAction:()=>q('#play'),setInterval(){},addEventListener:(name,fn)=>listeners.set(name,fn),
    setTimeout(cb,ms){timers.set(++timer,{cb,ms});return timer},clearTimeout:id=>timers.delete(id),
  });
  vm.runInContext(flow+'\nvoid startAuthStartup();',sandbox);
  return {q,flags,results,requests,timers,reloads,location,shellReload:()=>listeners.get('blue:before-shell-reload')(),send:(event,session)=>emit(event,session),
    runDeadline(){assert.equal(timers.size,1);const [row]=timers.values();assert.equal(row.ms,8000);row.cb()},
    click:()=>q('#game-auth-retry').onclick()};
}
test('missing auth shows retry and error on card and account; reload preserves the co-op URL',()=>{
  const url='https://test.example/blue/?game=knopik-go&coop=ABCDEFG&other=stay#focus';
  const f=fixture({auth:false,url});
  assert.equal(f.flags.has('auth-unavailable'),true);
  assert.equal(f.q('#game-auth-retry').hidden,false);
  assert.equal(f.q('#account-auth-retry').hidden,false);
  assert.equal(f.q('#auth-startup-feedback').hidden,false);
  assert.deepEqual(f.results,[]);
  f.click();
  assert.deepEqual(f.reloads,[url]);
  const plain=fixture({auth:false,url:'https://test.example/blue/?other=stay#focus'});
  plain.click();
  assert.deepEqual(plain.reloads,['https://test.example/blue/?other=stay&game=knopik-go#focus']);
});
test('timeout is not guest; an eventual success clears errors and restores the session',async()=>{
  const f=fixture();
  f.send('INITIAL_SESSION',null);
  assert.deepEqual(f.results,[]);
  f.runDeadline();
  assert.equal(f.flags.has('auth-unavailable'),true);
  assert.deepEqual(f.results,[]);
  f.requests[0].resolve({data:{session:{user:{id:'player'}}}});
  await tick();
  assert.equal(f.results[0].user.id,'player');
  assert.equal(f.q('#game-auth-retry').hidden,true);
  assert.equal(f.q('#auth-startup-feedback').textContent,'');
  assert.equal(f.timers.size,0);
});
test('blocked lookup retries in place without sign out or reloading',async()=>{
  const f=fixture();
  f.requests[0].resolve({error:{code:'temporarily_unavailable'},data:{session:null}});
  await tick();
  assert.deepEqual(f.results,[]);
  assert.equal(f.timers.size,0);
  assert.equal(f.q('#account-auth-startup').hidden,false);
  f.click();
  assert.equal(f.requests.length,2);
  assert.deepEqual(f.reloads,[]);
  f.requests[1].resolve({data:{session:null},error:null});
  await tick();
  assert.deepEqual(f.results,[null]);
  assert.equal(f.flags.has('auth-unavailable'),false);
});
test('retry reloads a still-stuck startup without adding requests or dropping the selected game',()=>{
  const f=fixture();
  f.runDeadline();
  f.click();
  assert.equal(f.requests.length,1);
  assert.deepEqual(f.reloads,['https://test.example/blue/?game=knopik-go']);
});
test('an actual sign-in event wins over a stale pending lookup',async()=>{
  const f=fixture();
  f.send('SIGNED_IN',{user:{id:'player'}});
  f.requests[0].resolve({data:{session:null}});
  await tick();
  assert.deepEqual(f.results,[{user:{id:'player'}}]);
  f.send('SIGNED_OUT',null);
  assert.deepEqual(f.results,[{user:{id:'player'}},null]);
});

test('shell replacement keeps the card open without attaching stale co-op or repair state',()=>{
  const active=fixture({gameId:'blue-one',url:'https://test.example/blue/?game=knopik-go&coop=ABCDEF&repair=1&other=stay#focus'});
  active.shellReload();
  assert.equal(active.location.href,'https://test.example/blue/?game=blue-one&other=stay#focus');
  const inactive=fixture({gameId:'blue-one',inDetail:false,url:'https://test.example/blue/?other=stay#focus'});
  inactive.shellReload();
  assert.equal(inactive.location.href,'https://test.example/blue/?other=stay#focus');
});

test('Escape cannot strand the welcome gate on a hidden launcher',()=>{
  assert.match(html,/<dialog id="blue-welcome"[^>]+closedby="none"/);
  const start=html.indexOf("welcomeDialog.addEventListener('keydown'");
  const end=html.indexOf('const welcomeLogo=',start);
  assert.ok(start>=0&&end>start);
  const listeners={};
  vm.runInNewContext(html.slice(start,end),{welcomeDialog:{addEventListener:(name,fn)=>listeners[name]=fn}});
  const prevented=[];
  for(const key of ['Escape','Tab','Enter'])listeners.keydown({key,preventDefault:()=>prevented.push(key)});
  listeners.cancel({preventDefault:()=>prevented.push('cancel')});
  assert.deepEqual(prevented,['Escape','cancel']);
});
