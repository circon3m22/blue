import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
const source=await readFile(new URL('../launcher/go2-install.js',import.meta.url),'utf8');
// Fast-forward a nine-minute installation through the real launcher API. The
// child becomes playable only when its cache, marker and active release agree.
function run(mode){
  const base='https://blue.test/blue/',scope=base+'go2/',release='1234567890abcdef1234';
  const build={release,bytes:1024,paths:['index.html']};
  let tick=0,registered=false,complete=false,onprogress=null;
  const marker={url:scope+'.go2-offline-complete'},cache={
    match:async key=>key===marker.url?{json:async()=>({release,entries:1,paths:build.paths})}:null,
    keys:async()=>[{url:scope+'index.html'},marker]
  };
  const caches={keys:async()=>complete?['go2-offline-v2-'+release+'-proof']:[],open:async()=>cache};
  class Channel{constructor(){const p=this.port1={close(){}};this.port2={reply:data=>queueMicrotask(()=>p.onmessage({data}))};}}
  const child={scriptURL:scope+'offline-sw.js',state:'activated',postMessage:(_,ports)=>ports[0].reply({state:'ready',release})};
  const reg={scope,installing:child,active:null,waiting:null};
  const sw={getRegistration:async()=>registered?reg:null,register:async()=>{registered=true;return reg;},
    addEventListener:(_,fn)=>onprogress=fn,removeEventListener:()=>{onprogress=null;}};
  const window={caches,BLUE_GAME_BUILDS:{go2:build}};
  function timer(fn,delay){
    if(delay!==250)return 1; // status replies are delivered through their real channel callback
    queueMicrotask(()=>{tick++;
      if(mode!=='stalled')onprogress?.({source:mode==='unrelated-worker'?{scriptURL:base+'sw.js'}:child,data:{
        type:'GO2_OFFLINE_PROGRESS',release:mode==='wrong-release'?'obsolete':release,state:'downloading',
        phase:tick<7?'download':'verify',loadedBytes:mode==='repeated'?0:(tick<7?tick:tick-7)*100,done:mode==='repeated'?0:tick
      }});
      if(tick===9){complete=true;reg.installing=null;reg.active=child;}
      fn();});return 1;
  }
  vm.runInNewContext(source,{URL,MessageChannel:Channel,location:{href:base},navigator:{onLine:true,serviceWorker:sw},window,caches,
    Date:{now:()=>1+tick*60_000},setTimeout:timer,clearTimeout(){}});
  return {install:()=>window.BlueGo2Installer.request('install'),ticks:()=>tick};
}
test('a slow but steadily progressing installation does not fail at four minutes',async()=>{
  const f=run('steady');assert.equal((await f.install()).installed,true);assert.equal(f.ticks(),9);
});
test('a dead worker, repeated counters or unrelated build events cannot keep an install alive',async()=>{
  for(const mode of ['stalled','repeated','wrong-release','unrelated-worker']){
    const f=run(mode);await assert.rejects(f.install(),/слишком много времени|прервал/);assert.ok(f.ticks()<9,mode);
  }
});
