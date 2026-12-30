const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.GO2||path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const {createHash}=require('node:crypto');
const cache=file=>'qa-'+createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex').slice(0,12);
const routeSource=read('campaign.js').match(/  function route\(target\)\{[\s\S]*?\n  \}/)?.[0];
assert.ok(routeSource);
const route=(href,target)=>vm.runInNewContext(routeSource+';route(target)',{URL,location:{href},target});
test('GO2 keeps the release/cache identity when a selected save starts from the title',()=>{
 const href='https://example.test/blue/go2/?v=d079&go2.r=R3&go2.retry=123';
 assert.equal(route(href,'./'),'/blue/go2/?v=d079&go2.r=R3&go2.retry=123');
 assert.equal(route(href,'./#load-auto'),'/blue/go2/?v=d079&go2.r=R3&go2.retry=123#load-auto');
});
test('consumed chapterStart/manual must not be copied during ordinary routing',()=>{
 const href='https://example.test/blue/go2/?chapterStart=select&manual=47&v=foo&go2.r=R3#beach';
 const clean=new URL(route(href,'/blue/go2/#beach'),'https://example.test');
 assert.equal(clean.hash,'#beach');assert.equal(clean.searchParams.get('v'),'foo');
 assert.equal(clean.searchParams.get('go2.r'),'R3');
 assert.equal(clean.searchParams.has('chapterStart'),false);assert.equal(clean.searchParams.has('manual'),false);
});
test('a newly requested chapter or manual load travels with its own one-time flag',()=>{
 const href='https://example.test/blue/go2/?chapterStart=select&manual=47&go2.r=R3#beach';
 const winter=new URL(route(href,'./winter.html?manual=52#intro:approach'),'https://example.test');
 assert.equal(winter.pathname,'/blue/go2/winter.html');
 assert.equal(winter.searchParams.get('manual'),'52');
 assert.equal(winter.searchParams.get('go2.r'),'R3');
 assert.equal(winter.searchParams.has('chapterStart'),false);
});
test('explicit Retry creates one new versioned URL and preserves chapter hash',()=>{
 const s=read('boot.js');
 const handler=s.match(/ retry\.addEventListener\('click',\(\)=>\{[\s\S]*?\n \}\)/)?.[0];
 const build=s.match(/const build='([^']+)'/)?.[1];
 assert.ok(handler);assert.ok(build);
 const nav=[],listeners=[];
 const location={href:'https://example.test/blue/go2/?v=old#beach',replace:url=>nav.push(url)};
 vm.runInNewContext(handler,{retry:{addEventListener(name,fn){assert.equal(name,'click');listeners.push(fn)}},location,URL,build,Date:{now:()=>12345}});
 assert.equal(nav.length,0);listeners[0]();
 assert.equal(nav.length,1);
 const url=new URL(nav[0]);assert.equal(url.searchParams.get('v'),'old');assert.equal(url.searchParams.get('go2.r'),build);
 assert.equal(url.searchParams.get('go2.retry'),(12345).toString(36));assert.equal(url.hash,'#beach');
});
test('the mobile wrapper passes release and retry identity into the real island/winter iframe',()=>{
 const script=read('landscape.html').match(/<script>\s+let frame = document.querySelector[\s\S]*?<\/script>/)?.[0].replace(/^<script>|<\/script>$/g,'');
 assert.ok(script);
 for(const file of ['index.html','winter.html']){
  const page=file==='winter.html'?'winter':'island';
  const address=new URL('https://example.test/blue/go2/landscape.html');
  address.searchParams.set('page',page);
  address.searchParams.set('query','?v=old&go2.r=R3&go2.retry=123');
  address.hash='#beach';
  const listeners={},frame={inert:false,hasAttribute:k=>!!frame[k],addEventListener:(name,fn)=>listeners[name]=fn};
  let mirrored;const child={location:new URL('about:blank'),addEventListener(){}};
  frame.contentWindow=child;
  vm.runInNewContext(script,{URL,URLSearchParams,location:address,window:{go2Portrait:false},matchMedia:()=>({matches:false}),
   document:{querySelector:()=>frame},addEventListener(){},history:{replaceState(s,t,url){mirrored=url}}});
  const dst=new URL(frame.src);
  assert.equal(dst.pathname,page==='winter'?'/blue/go2/winter.html':'/blue/go2/');
  assert.equal(dst.searchParams.get('v'),'old');assert.equal(dst.searchParams.get('go2.r'),'R3');assert.equal(dst.searchParams.get('go2.retry'),'123');assert.equal(dst.hash,'#beach');
  child.location=dst;listeners.load({currentTarget:frame});assert.equal(mirrored,dst.href);
  const html=read(file);
  assert.ok(html.includes(`src="./boot.js?v=${cache('boot.js')}"`));
  assert.ok(html.includes(`src="./campaign.js?v=${cache('campaign.js')}"`));
  assert.ok(html.includes(`src="./title.js?v=${cache('title.js')}"`));
 }
});
test('phone entry forwards the actual query as a single encoded wrapper parameter',()=>{
 const source=read('phone.js');
 const routes=[],window={stop(){}};
 const target=new URL('https://example.test/blue/go2/?v=old&go2.r=R3&go2.retry=123#beach');
 target.replace=url=>routes.push(url);
 vm.runInNewContext(source,{URL,URLSearchParams,location:target,window,top:window,
  navigator:{maxTouchPoints:5},screen:{width:390,height:844},matchMedia:q=>({matches:q==='(pointer:coarse)'})});
 assert.equal(routes.length,1);const dst=new URL(routes[0]);
 assert.equal(dst.pathname,'/blue/go2/landscape.html');
 assert.equal(dst.searchParams.get('query'),target.search);assert.equal(dst.hash,target.hash);
});
test('a finished voyage promotes exactly one prepared document even when its first frame is late',()=>{
 const script=read('landscape.html').match(/<script>\s+let frame = document.querySelector[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'')
 for(const early of [false,true]){
  const events=[],navigations=[]
  const make=name=>({
   style:{},addEventListener(){},hasAttribute(k){return k in this},
   setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
   remove(){events.push('remove:'+name)},focus(){events.push('focus:'+name)},
   contentWindow:{Event:class{constructor(type){this.type=type}},location:new URL('https://example.test/blue/go2/#arrival'),go2Standby:true,
     addEventListener(){},dispatchEvent(e){events.push(e.type);assert.equal(this.go2Standby,false)}}
  })
  const frame=make('winter'),coast=make('island'),window={go2Portrait:false}
  frame.contentWindow.location.replace=url=>navigations.push(url)
  vm.runInNewContext(script,{URL,URLSearchParams,window,location:new URL('https://example.test/blue/go2/landscape.html?page=winter'),
   document:{querySelector:()=>frame,createElement:()=>coast,body:{append(el){assert.equal(el,coast);events.push('append:island')}}},
   addEventListener(){},history:{replaceState(){}},matchMedia:()=>({matches:false})})
  const trip=window.go2Journey
  trip.prepare('/blue/go2/?v=release#arrival')
  assert.equal(coast.src,'/blue/go2/?v=release#arrival')
  assert.equal(trip.loading,true)
  trip.rendered(frame.contentWindow)
  assert.equal(trip.loading,true)
  if(early)trip.rendered(coast.contentWindow)
  assert.equal(coast.inert,true)
  assert.equal(coast.style.opacity,'0')
  assert.deepEqual(events,['append:island'])
  trip.arrive()
  assert.deepEqual(events,['append:island','remove:winter','go2land','focus:island'])
  assert.equal(coast.inert,false)
  assert.equal(coast.contentWindow.go2Standby,false)
  assert.equal(trip.loading,false)
  // Late first-frame notification and repeated arrival cannot cause another
  // island load, second commit, or removal of the promoted iframe.
  if(!early)trip.rendered(coast.contentWindow)
  trip.arrive()
  assert.deepEqual(events,['append:island','remove:winter','go2land','focus:island'])
  assert.deepEqual(navigations,[])
 }
})

// Changed runtime assets in this release must resolve to the exact content.
test('revised scripts and styles use a consistent content-based URL',()=>{
 const files=["atlas-landmarks.js","keep-art.js","house-loot.js","interface.css","townsfolk.js","eyrie.css","afterglow.js","eyrie.js","jungle.js","bay.js","sahur.js","fauna.js","field-book.js","field-book.css","forage.js","field-ui.css","touch-play.js","meadow.js","arsenal.js", "campaign.js", "eagle.css", "gear.js", "prologue.js", "raids.js", "stalls.js", "stock.js", "boot.js", "crossing.js", "forest.js", "landing.js", "locker.js", "photo-gallery.css", "pro-light.js", "rescue.js", "skebob.js", "surface-cache.js", "terrain-work.js", "title.js", "world-stream.js"];
 for(const name of files){
  const refs=['index.html','winter.html','landscape.html'].filter(file=>read(file).includes('./'+name));
  assert.ok(refs.length,`missing ${name}`);
  for(const file of refs)assert.ok(read(file).includes(`./${name}?v=${cache(name)}"`),`${name} has a stale version in ${file}`);
 }
});

// First-entry film may now be skipped at the player's express choice after
// BLUE. The voyage and arrival keep their original native cutscenes.
test('controlled title skip is deliberate, independent of successful watching, and not a legacy global cutscene bypass',()=>{
 for(const name of ['index.html','winter.html'])assert.ok(!read(name).includes('scene-skip.css'))
 for(const name of ['crossing.js','landing.js'])assert.ok(!/skipReel|crossingSkip|go2-skip|skipRequested|go2\.ident\.started/.test(read(name)),`legacy skip hook in ${name}`)
 const title=read('title.js');assert.match(title,/if\(watched\).*go2\.ident\.v5\.seen/);assert.match(title,/if\(skipped\)write\('go2\.ident\.v5\.dismissed','1'\)/);
 const block=title.slice(title.indexOf('  function clearSkip(){'),title.indexOf('  function intro(replay'));
 assert.ok(block.includes('skip.onpointerdown')&&block.includes('skip.onclick')&&block.includes('allowSkip'));
 const api=vm.runInNewContext(`let film=true,faulted=false,skipStarted=false,skipTimer,holdSkip,skipPointer=null,clock=0,results=[],timers=new Map(),sequence=0;
 let skip={hidden:true,classList:{add(){},remove(){}},setPointerCapture(){}};
 const setTimeout=(fn,ms)=>{timers.set(++sequence,{fn,at:clock+ms});return sequence},clearTimeout=id=>timers.delete(id);
 function tick(ms){let target=clock+ms;while(true){const next=[...timers].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;clock=next[1].at;timers.delete(next[0]);next[1].fn()}clock=target}
 function finish(watched,skipped){results.push([watched,skipped]);clearSkip();film=false}
 `+block+`;({skip,allowSkip,tick,results,press(){skip.onpointerdown({button:0,pointerId:1,stopPropagation(){}})},release(){skip.onpointerup({pointerId:1})},activate(){skip.onclick({detail:0,stopPropagation(){}})}})`);
 api.allowSkip();api.tick(2999);assert.equal(api.skip.hidden,true);api.tick(1);assert.equal(api.skip.hidden,false);
 api.press();api.tick(200);api.release();api.tick(700);assert.equal(api.results.length,0);
 api.press();api.tick(699);assert.equal(api.results.length,0);api.tick(1);assert.deepEqual(JSON.parse(JSON.stringify(api.results)),[[false,true]]);
 assert.equal(api.skip.hidden,true);api.activate();assert.equal(api.results.length,1);
})
