const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.GO2||path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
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
  assert.match(html,/src="\.\/boot\.js\?v=pass8"/);
  assert.match(html,/src="\.\/campaign\.js\?v=pass9"/);
  assert.match(html,/src="\.\/title\.js\?v=pass9"/);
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
test('the beach stays offscreen until both the first render and end of the voyage',()=>{
 const script=read('landscape.html').match(/<script>\s+let frame = document.querySelector[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'')
 for(const early of [false,true]){
  const events=[]
  const make=()=>({
   style:{},addEventListener(){},hasAttribute(k){return k in this},
   setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
   remove(){events.push('remove')},focus(){events.push('focus')},
   contentWindow:{Event:class{constructor(type){this.type=type}},location:new URL('https://example.test/blue/go2/#arrival'),
     addEventListener(){},dispatchEvent(e){events.push(e.type)}}
  })
  const frame=make(),coast=make(),window={go2Portrait:false}
  vm.runInNewContext(script,{URL,URLSearchParams,window,location:new URL('https://example.test/blue/go2/landscape.html?page=winter'),
   document:{querySelector:()=>frame,createElement:()=>coast,body:{append(el){assert.equal(el,coast)}}},
   addEventListener(){},history:{replaceState(){}},matchMedia:()=>({matches:false}),setTimeout:()=>1,clearTimeout(){}})
  const trip=window.go2Journey
  trip.prepare('/blue/go2/?v=release#arrival')
  assert.equal(coast.src,'/blue/go2/?v=release#arrival')
  assert.equal(trip.loading,true)
  trip.rendered(frame.contentWindow)
  assert.equal(trip.loading,true)
  if(early)trip.rendered(coast.contentWindow)
  else trip.arrive()
  assert.equal(coast.inert,true)
  assert.equal(coast.style.opacity,'0')
  assert.deepEqual(events,[])
  if(early)trip.arrive()
  else trip.rendered(coast.contentWindow)
  assert.deepEqual(events,['go2land','remove','focus'])
  assert.equal(coast.inert,false)
  assert.equal(trip.loading,false)
 }
})
