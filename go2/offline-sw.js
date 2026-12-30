/* Standalone opt-in GO2 pack (scope: /go2/). Every file is verified before
   a complete marker is committed. Never intercept unrelated BLUE games. */
importScripts('./offline-manifest.js');
const manifest=self.GO2_OFFLINE_MANIFEST,scope=new URL(self.registration.scope),PREFIX='go2-offline-v2-',own=PREFIX+manifest.release+'-',MARKER=new URL('./.go2-offline-complete',scope).href;
const files=new Map(manifest.entries.map(([name,size,hash])=>[new URL(name,scope).href,{name,size,hash}]));
const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function tell(state,detail={}){
  const clients=await self.clients.matchAll({includeUncontrolled:true,type:'window'});
  for(const client of clients)if(client.url.startsWith(scope.href))client.postMessage({type:'GO2_OFFLINE_PROGRESS',state,release:manifest.release,total:files.size,bytes:manifest.bytes,...detail});
}
async function verified(url,meta){
  const response=await fetch(url,{cache:'no-store',credentials:'same-origin'});
  if(!response.ok||response.type==='opaque')throw Error('HTTP '+response.status+' · '+meta.name);
  const bytes=await response.clone().arrayBuffer();
  if(bytes.byteLength!==meta.size||await sha256(bytes)!==meta.hash)throw Error('Файл изменился или загружен не полностью: '+meta.name);
  return response;
}
async function complete(){
  const names=(await caches.keys()).filter(name=>name.startsWith(own)).sort().reverse();
  for(const name of names){const cache=await caches.open(name),marker=await cache.match(MARKER);if(!marker)continue;
    try{const data=await marker.json();if(data.release===manifest.release&&data.entries===files.size)return {name,cache};}catch{}
  }return null;
}
async function download(force=false){
  const previous=await complete();if(previous&&!force){await tell('ready',{done:files.size,loadedBytes:manifest.bytes});return previous;}
  const name=own+Date.now()+'-'+Math.random().toString(36).slice(2),cache=await caches.open(name);
  let done=0,loadedBytes=0,stop=false;
  try{
    await tell('downloading',{done,loadedBytes});
    const queue=[...files];let at=0;
    async function worker(){try{while(!stop&&at<queue.length){const [url,meta]=queue[at++],response=await verified(url,meta);await cache.put(url,response);done++;loadedBytes+=meta.size;if(done%5===0||done===files.size)await tell('downloading',{done,loadedBytes});}}catch(error){stop=true;throw error;}}
    const results=await Promise.allSettled([worker(),worker(),worker()]);const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
    if(done!==files.size)throw Error('Пакет загружен не полностью.');
    await cache.put(MARKER,new Response(JSON.stringify({release:manifest.release,entries:files.size,bytes:manifest.bytes}),{headers:{'content-type':'application/json'}}));
    await tell('ready',{done,loadedBytes});return {name,cache};
  }catch(error){await caches.delete(name);await tell('error',{message:String(error.message||error)});throw error;}
}
self.addEventListener('install',event=>event.waitUntil(download()));
// Activation cannot happen while the previous active worker still serves
// clients. Remove only GO2 caches from other releases after successful activation.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const selected=await complete();if(!selected)return;
  await Promise.all((await caches.keys()).filter(n=>n.startsWith(PREFIX)&&n!==selected.name).map(n=>caches.delete(n)));
})()));
function canonical(request){
  const url=new URL(request.url);if(url.origin!==scope.origin)return null;
  url.search='';url.hash='';if(url.pathname===scope.pathname)url.pathname+='index.html';
  return files.has(url.href)?url.href:null;
}
async function range(request,response){
  const value=request.headers.get('range');if(!value)return response;
  const m=/^bytes=(\d*)-(\d*)$/i.exec(value);if(!m||!m[1]&&!m[2])return response;
  const blob=await response.blob(),size=blob.size;
  let start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2])),end=m[1]?(m[2]?Math.min(size-1,Number(m[2])):size-1):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  const headers=new Headers(response.headers);headers.delete('Content-Encoding');headers.set('Content-Length',String(end-start+1));headers.set('Content-Range',`bytes ${start}-${end}/${size}`);headers.set('Accept-Ranges','bytes');
  return new Response(blob.slice(start,end+1),{status:206,headers});
}
function missing(navigation){
  if(!navigation)return new Response('GO2 offline pack needs repair',{status:503});
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><html lang="ru"><title>KNOPIK GO2</title><body style="background:#231935;color:#fff4d7;font:18px system-ui;padding:24px"><h1>Пакет игры повреждён</h1><p>Подключитесь к интернету и восстановите офлайн-копию. Ваши сохранения не затронуты.</p><button id="retry">Повторить</button> <button id="remove">Открыть онлайн</button><script>document.getElementById('retry').onclick=()=>location.reload();document.getElementById('remove').onclick=async()=>{if(confirm('Отключить только офлайн-пакет GO2? Сохранения останутся.')){const r=await navigator.serviceWorker.getRegistration();if(r?.scope.endsWith('/go2/'))await r.unregister();location.reload()}}</script></body></html>`,{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}});
}
let selected;
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;const key=canonical(event.request);if(!key)return;
  event.respondWith((async()=>{
    selected??=complete();const pack=await selected;
    if(!pack){selected=null;return missing(event.request.mode==='navigate');}
    let cached=await pack.cache.match(key);
    // Repair only with the bytes of this release; never mix a newer HTML or
    // shader with files from the current pinned pack.
    if(!cached)try{cached=await verified(key,files.get(key));await pack.cache.put(key,cached.clone());}catch{return missing(event.request.mode==='navigate');}
    return range(event.request,cached);
  })());
});
let repairJob;
self.addEventListener('message',event=>{
  if(!['GO2_OFFLINE_STATUS','GO2_OFFLINE_REPAIR'].includes(event.data?.type)||!event.source?.url?.startsWith(scope.href))return;
  const port=event.ports?.[0];if(!port)return;
  event.waitUntil((async()=>{
    if(event.data.type==='GO2_OFFLINE_REPAIR'){
      try{repairJob??=download(true).finally(()=>{repairJob=null});const next=await repairJob;selected=Promise.resolve(next);}
      catch(error){port.postMessage({state:'error',message:String(error.message||error)});return;}
    }
    const pack=await complete();let count=0;if(pack)for(const url of files.keys())if(await pack.cache.match(url))count++;
    port.postMessage({state:pack&&count===files.size?'ready':'error',release:manifest.release,done:count,total:files.size,bytes:manifest.bytes,loadedBytes:pack&&count===files.size?manifest.bytes:0,message:pack&&count===files.size?'Офлайн-копия готова.':'Офлайн-копия неполная. Повторите загрузку при наличии сети.'});
  })());
});
