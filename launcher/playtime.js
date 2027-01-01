'use strict';
((root) => {
  const games = ['knopik-go','knopik-tap','irbis-game','ottisk','blue-game','go2'];
  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const duration = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

  // Keep the existing, device-only counters independent of cloud totals.
  function create({client,account,storage,isCurrent,changed=()=>{}}) {
    if (!uuid.test(account) || !client?.rpc) return null;
    const prefix = 'blue:playtime:'+account+':';
    const cacheKey = prefix+'remote-v1';
    const idKey = prefix+'device';
    let device, remote={}, stopped=false, inFlight;
    const current = () => !stopped && isCurrent();
    try {
      device=storage.getItem(idKey);
      if (!uuid.test(device)) {
        storage.setItem(idKey,root.crypto.randomUUID());
        device=storage.getItem(idKey);
      }
      if (!uuid.test(device)) return null;
      const cache=JSON.parse(storage.getItem(cacheKey)||'{}');
      if(cache?.device===device && cache.totals) remote=cache.totals;
    } catch { if(!uuid.test(device))return null; }

    function local(game) {
      try { return duration(Number(storage.getItem(prefix+game+':ms'))); }
      catch { return 0; }
    }
    function read(game) {
      if(!current()||!games.includes(game))return 0;
      const entry=remote[game];
      return Math.max(local(game),duration(entry?.own))+duration(entry?.other);
    }
    async function sync() {
      if(!current())return;
      if(root.navigator?.onLine===false){changed('offline');return;}
      try {
        if(storage.getItem(idKey)!==device) return;
        const counters={};
        for(const game of games){
          const n=local(game);
          if(n>0&&n<=3155760000000)counters[game]=n;
        }
        const send=()=>client.rpc('sync_blue_playtime',{
          p_account:account,p_device:device,p_counters:counters
        });
        let {data,error}=await send();
        // Keep the other titles syncing during rollout of the GO2 migration.
        const pending=error?.code==='23514' && counters.go2 && current();
        if(pending){
          delete counters.go2;
          ({data,error}=await send());
        }
        if(!current()||storage.getItem(idKey)!==device)return;
        if(error||!Array.isArray(data))throw new Error('Playtime unavailable');
        for(const {game,own_ms,other_ms} of data){
          if(!games.includes(game))continue;
          const previous=remote[game];
          remote[game]={
            own:Math.max(duration(own_ms),duration(previous?.own)),
            other:Math.max(duration(other_ms),duration(previous?.other))
          };
        }
        storage.setItem(cacheKey,JSON.stringify({device,totals:remote}));
        changed(pending?'pending':'synced');
      } catch { if(current())changed('pending'); }
    }
    function flush(){
      return inFlight??=Promise.resolve().then(sync).finally(()=>{inFlight=null});
    }
    const controller=new AbortController();
    const events={signal:controller.signal};
    const wake=()=>{if(!root.document.hidden)void flush();};
    for(const type of ['online','offline','pageshow','focus'])root.addEventListener(type,wake,events);
    root.document.addEventListener('visibilitychange',wake,events);
    const interval=root.setInterval(wake,60000);
    void flush();
    return {account,read,flush,stop(){
      stopped=true;controller.abort();root.clearInterval(interval);
    }};
  }
  root.BluePlaytime={create};
})(globalThis);
