/* A level clear and its best time are monotonic facts, not a savestate to replace. */
(function(root){
  "use strict";
  const legacyKey = "blue-game-progress";
  const factKey = legacyKey + ":fact:v1:";
  const validTime = n => typeof n === "number" && Number.isFinite(n) && n >= 0;
  function validLevel(n,count){return Number.isInteger(n) && n >= 0 && n < count;}
  function merge(count,...sources){
    const result={};
    for(const source of sources)for(const [key,value] of Object.entries(source??{})){
      const level=Number(key);
      if(!validLevel(level,count)||String(level)!==key||!validTime(value))continue;
      if(!Object.hasOwn(result,key)||value<result[key])result[key]=value;
    }
    return result;
  }
  function decode(raw,count){
    if(raw===null)return {values:{},compatible:true};
    try {
      const parsed=JSON.parse(raw);
      if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return {values:{},compatible:false};
      const values=merge(count,parsed);
      return {values,compatible:Object.keys(parsed).length===Object.keys(values).length};
    } catch {return {values:{},compatible:false};}
  }
  function create({storage,legacyStorage=storage,account=null,count}){
    const scope=account===null?"":typeof account==="string"&&/^[a-zA-Z0-9_-]{1,128}$/.test(account)?`blue:save:${account}:blue-game:`:null;
    const prefix=scope===null?null:scope+factKey;
    const legacyEventKey=scope===null?null:scope+legacyKey;
    let pending={},visible={};
    function token(level,time){return prefix+level+":"+String(time);}
    function fact(key){
      if(prefix===null||typeof key!=="string"||!key.startsWith(prefix))return null;
      const parts=key.slice(prefix.length).split(":");
      if(parts.length!==2)return null;
      const level=Number(parts[0]),time=Number(parts[1]);
      if(!validLevel(level,count)||String(level)!==parts[0]||!validTime(time)||String(time)!==parts[1])return null;
      return {key,level,time};
    }
    function confirmed(key){try{return storage?.getItem(key)==="1";}catch{return false;}}
    function scan(){
      const entries=[];let complete=true;
      try {
        if(prefix===null||!storage)throw new Error("Unscoped storage");
        const keys=new Set();
        if(!Number.isSafeInteger(storage.length)||storage.length<0)throw new Error("Unavailable storage index");
        // A concurrent compaction can shift numbered keys; the next sync will
        // see the remainder. Missing a fact for a scan cannot delete it.
        for(let i=0,n=storage.length;i<n;i++)keys.add(storage.key(i));
        for(const key of keys){
          const entry=fact(key);
          if(entry&&storage.getItem(key)==="1")entries.push(entry);
        }
      } catch {complete=false;}
      const values=merge(count,...entries.map(e=>({[e.level]:e.time})));
      return {entries,values,complete};
    }
    function readLegacy(){
      try {
        if(!legacyStorage||scope===null)throw new Error("Unscoped storage");
        const raw=legacyStorage.getItem(legacyKey);
        return {...decode(raw,count),ok:true};
      } catch {return {values:{},ok:false,compatible:false};}
    }
    function covers(values,wanted){return Object.entries(wanted).every(([i,time])=>Object.hasOwn(values,i)&&values[i]<=time);}
    function compact(found){
      if(!found.complete)return;
      // Strict dominance is transitive and acyclic. Even if another writer
      // compacts the better fact, that requires a strictly better proof.
      // Consequently concurrent cleanups can never remove the last minimum.
      for(const entry of found.entries){
        const best=found.values[entry.level];
        if(best<entry.time&&confirmed(token(entry.level,best))&&confirmed(entry.key)){
          try {storage.removeItem(entry.key);} catch { /* Optional reclamation. */ }
        }
      }
    }
    function writeFact(level,time){
      if(prefix===null||!storage)return false;
      const key=token(level,time);
      try {
        if(storage.getItem(key)!=="1")storage.setItem(key,"1");
        return confirmed(key);
      } catch {return false;}
    }
    function sync(legacyEventRaw){
      // Capture the exact value from a legacy writer's storage event too; a
      // subsequent old window may already have overwritten the mirror again.
      const old=readLegacy();
      pending=merge(count,pending,old.values,typeof legacyEventRaw==="string"?decode(legacyEventRaw,count).values:{});
      let found=scan(),proofs=found.values;compact(found);
      function persist(){
        for(const [key,time] of Object.entries(pending)){
          if(covers(proofs,{[key]:time}))continue;
          if(writeFact(Number(key),time))proofs=merge(count,proofs,{[key]:time});
        }
        // A fact may have been compacted after write/readback by a better fact.
        // Rescan, but do not forget the verified proof: compaction is monotone.
        found=scan();proofs=merge(count,proofs,found.values);compact(found);
        for(const [key,time] of Object.entries(pending))if(covers(proofs,{[key]:time}))delete pending[key];
        visible=merge(count,visible,proofs,pending);
      }
      persist();
      // Keep old builds/BLUE ONE compatible, but never project an unverified
      // old record away. Read again immediately before publication; an old
      // writer can race even this read, hence the independent immutable facts.
      let fresh=readLegacy();
      if(!covers(proofs,fresh.values)){
        pending=merge(count,pending,fresh.values);persist();fresh=readLegacy();
      }
      pending=merge(count,pending,fresh.values);
      for(const [key,time] of Object.entries(pending))if(covers(proofs,{[key]:time}))delete pending[key];
      visible=merge(count,visible,fresh.values,pending);
      let mirrorOk=false;
      if(fresh.ok&&fresh.compatible&&found.complete&&covers(proofs,fresh.values)){
        if(covers(fresh.values,proofs))mirrorOk=true;
        else try {
          legacyStorage.setItem(legacyKey,JSON.stringify(proofs));
          const check=readLegacy();
          mirrorOk=check.ok&&covers(check.values,proofs);
          // If a concurrent old writer won this instant, keep its valid facts
          // pending, not silently retired or overwritten by a stale snapshot.
          pending=merge(count,pending,check.values);
          for(const [key,time] of Object.entries(pending))if(covers(proofs,{[key]:time}))delete pending[key];
          visible=merge(count,visible,check.values,pending);
        } catch { /* Independent verified facts are still durable. */ }
      }
      return {values:{...visible},pending:{...pending},durable:Object.keys(pending).length===0,readable:found.complete&&fresh.ok,mirrorOk};
    }
    function record(level,time){
      if(!validLevel(level,count)||!validTime(time))throw new Error("Invalid level result");
      pending=merge(count,pending,{[level]:time});
      return sync();
    }
    return {sync,record,legacyEventKey,relevant:key=>typeof key==="string"&&scope!==null&&(key===legacyEventKey||key.startsWith(prefix))};
  }
  const api=Object.freeze({create,merge});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.BlueGameProgress=api;
})(globalThis);
