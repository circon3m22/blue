import {readCoopSnapshot,type CoopEngine,type CoopSnapshot} from "./coop-engine.ts";
import type {CoopRoom} from "./coop-protocol.ts";

// A room checkpoint is temporary shared training state, not a personal save.
// One account-owned record, only replaced after a confirmed room/round entry.
export const coopWorldKey=(room:CoopRoom)=>`knopik-go:coop-world:${room.id}:${room.round}`;
const legacyWriterKey=(room:CoopRoom)=>`knopik-go:coop-world-writer:${room.id}:${room.round}`;
export const COOP_WORLD_DB="knopik-go-coop-world";
export const COOP_WORLD_STORE="host-checkpoints";
export type WorldIdentity={owner:string;roomId:string;round:number;seed:number;mode:CoopRoom["mode"];level:number};
export type WorldRecord=WorldIdentity&{v:1;writer:string;seq:number;raw:string};
export type WorldWriteStatus="durable"|"session-only"|"unavailable"|"superseded";
type Decision<T>={value:T;write?:WorldRecord|null};
export type WorldBackend=<T>(owner:string,decide:(current:unknown)=>Decision<T>)=>Promise<T>;
type Legacy=Pick<Storage,"getItem"|"setItem"|"removeItem"|"key"|"length">;
type Verified={state:CoopSnapshot;raw:string};
type DurableAnchor={seq:number;raw:string};
type LegacyProof={writer:string;anchor:DurableAnchor|null};
type Prepared={kind:"ready";state:CoopSnapshot;writer:HostWorldWriter;status:WorldWriteStatus;restored:boolean}|{kind:"missing"|"conflict"|"superseded"};
const MAX_SNAPSHOT_CHARS=1_000_000;
const worldIdentity=(owner:string,room:CoopRoom):WorldIdentity=>({owner,roomId:room.id,round:room.round,seed:room.seed,mode:room.mode,level:room.level_id});
function sameIdentity(a:unknown,b:WorldIdentity):boolean{
 if(!a||typeof a!=="object")return false;
 const r=a as WorldIdentity;
 return r.owner===b.owner&&r.roomId===b.roomId&&r.round===b.round&&r.seed===b.seed&&r.mode===b.mode&&r.level===b.level;
}
function recordShape(value:unknown):WorldRecord|null{
 if(!value||typeof value!=="object")return null;
 const r=value as WorldRecord;
 return r.v===1&&typeof r.owner==="string"&&typeof r.roomId==="string"&&Number.isSafeInteger(r.round)&&r.round>=1&&Number.isSafeInteger(r.seed)&&r.seed>0&&["campaign","arcade","abyss"].includes(r.mode)&&Number.isSafeInteger(r.level)&&r.level>=1&&typeof r.writer==="string"&&Number.isSafeInteger(r.seq)&&r.seq>=1&&typeof r.raw==="string"&&r.raw.length<=MAX_SNAPSHOT_CHARS?r:null;
}
function equalRecord(a:unknown,b:WorldRecord|null){
 if(b===null)return a===undefined;
 const r=recordShape(a);return !!r&&sameIdentity(r,b)&&r.writer===b.writer&&r.seq===b.seq&&r.raw===b.raw;
}
function decode(raw:unknown,engine:CoopEngine):Verified|null{
 if(typeof raw!=="string"||raw.length>MAX_SNAPSHOT_CHARS)return null;
 try{const state=readCoopSnapshot(JSON.parse(raw),engine);return state?{state,raw}:null;}catch{return null;}
}
function currentLegacy(room:CoopRoom,legacy:Legacy|null,engine:CoopEngine):{copy:Verified|null;proof:LegacyProof|null}{
 let copy:Verified|null=null;
 try{copy=decode(legacy?.getItem(coopWorldKey(room)),engine);}catch{}
 // Old clients know only the raw key. Metadata is optional; lineage is valid
 // only when it binds the exact raw copy and last exact durable predecessor.
 try{
  const meta=JSON.parse(legacy?.getItem(legacyWriterKey(room))??"null");
  if(!copy||typeof meta?.writer!=="string"||meta.seq!==copy.state.seq||meta.raw!==copy.raw)return {copy,proof:null};
  const baseRaw=meta.baseSeq===meta.seq&&meta.baseRaw===null?meta.raw:meta.baseRaw;
  const base=Number.isSafeInteger(meta.baseSeq)&&meta.baseSeq>=1&&meta.baseSeq<=meta.seq&&typeof baseRaw==="string"&&baseRaw.length<=MAX_SNAPSHOT_CHARS?decode(baseRaw,engine):null;
  const anchor=base&&base.state.seq===meta.baseSeq?{seq:meta.baseSeq,raw:baseRaw}:null;
  return {copy,proof:{writer:meta.writer,anchor}};
 }catch{return{copy,proof:null};}
}
function browserLegacy():Legacy|null{try{return sessionStorage;}catch{return null;}}
/** One transactional record per owner; resolve only after exact readback and transaction commit.
 * IDB serializes concurrent writers, including tabs where Web Locks are unavailable. */
export const transactCoopWorld:WorldBackend=async(owner,decide)=>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  let request:IDBOpenDBRequest;try{request=indexedDB.open(COOP_WORLD_DB,1);}catch(error){reject(error);return;}
  let done=false;const fail=(error:unknown)=>{if(!done){done=true;clearTimeout(timer);reject(error);}};
  const timer=setTimeout(()=>fail(new Error("Room checkpoint open timed out")),4000);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(COOP_WORLD_STORE))request.result.createObjectStore(COOP_WORLD_STORE,{keyPath:"owner"});};
  request.onerror=()=>fail(request.error??new Error("Cannot open room checkpoint"));
  request.onblocked=()=>fail(new Error("Room checkpoint is locked"));
  request.onsuccess=()=>{if(done)request.result.close();else{done=true;clearTimeout(timer);resolve(request.result);}};
 });
 return new Promise((resolve,reject)=>{
  let tx:IDBTransaction;try{tx=db.transaction(COOP_WORLD_STORE,"readwrite");}catch(error){db.close();reject(error);return;}
  const store=tx.objectStore(COOP_WORLD_STORE);let result:ReturnType<typeof decide>["value"],verified=false,error:unknown=null;
  const abort=(reason:unknown)=>{error=reason;try{tx.abort();}catch{}};
  const timer=setTimeout(()=>abort(new Error("Room checkpoint transaction timed out")),4000);
  tx.onabort=()=>{clearTimeout(timer);db.close();reject(error??tx.error??new Error("Room checkpoint transaction aborted"));};
  tx.onerror=()=>{error??=tx.error;};
  tx.oncomplete=()=>{clearTimeout(timer);db.close();if(verified)resolve(result);else reject(new Error("Room checkpoint readback not complete"));};
  const get=store.get(owner);
  get.onsuccess=()=>{
   try{
    const decision=decide(get.result);result=decision.value;
    if(decision.write===undefined){verified=true;return;}
    const write=decision.write===null?store.delete(owner):store.put(decision.write);
    write.onsuccess=()=>{
     const check=store.get(owner);
     check.onsuccess=()=>{if(equalRecord(check.result,decision.write??null))verified=true;else abort(new Error("Room checkpoint readback mismatch"));};
    };
   }catch(reason){abort(reason);}
  };
 });
};

function makeRecord(identity:WorldIdentity,writer:string,copy:Verified):WorldRecord{return {...identity,v:1,writer,seq:copy.state.seq,raw:copy.raw};}
function writeLegacy(legacy:Legacy|null,room:CoopRoom,writer:string,copy:Verified,anchor:DurableAnchor|null){
 if(!legacy)return false;
 try{
  legacy.setItem(coopWorldKey(room),copy.raw);
  if(legacy.getItem(coopWorldKey(room))!==copy.raw)return false;
  const meta=JSON.stringify({writer,seq:copy.state.seq,raw:copy.raw,baseSeq:anchor?.seq??null,baseRaw:anchor&&anchor.raw!==copy.raw?anchor.raw:null});
  legacy.setItem(legacyWriterKey(room),meta);
  return legacy.getItem(legacyWriterKey(room))===meta;
 }catch{return false;}
}
/** Only the server-confirmed room's earlier rounds; never another account/room key. */
export function pruneLegacyCoopWorld(room:CoopRoom,closed=false,legacy=browserLegacy()){
 if(!legacy)return;
 try{
  const keys=Array.from({length:legacy.length},(_,i)=>legacy.key(i)).filter((k):k is string=>!!k);
  for(const key of keys)for(const prefix of [`knopik-go:coop-world:${room.id}:`,`knopik-go:coop-world-writer:${room.id}:`]){
   if(!key.startsWith(prefix))continue;
   const suffix=key.slice(prefix.length),round=Number(suffix);
   if(/^\d+$/.test(suffix)&&Number.isSafeInteger(round)&&(closed?round<=room.round:round<room.round))legacy.removeItem(key);
  }
 }catch{}
}
export class HostWorldWriter{
 private active=true;
 private pending=false;
 private lastSeq:number;
 private identity:WorldIdentity;private room:CoopRoom;readonly id:string;private legacyWriter:string;private anchor:DurableAnchor|null;private claimed:boolean;private backend:WorldBackend;private legacy:Legacy|null;
 constructor(identity:WorldIdentity,room:CoopRoom,id:string,claimed:boolean,backend:WorldBackend,legacy:Legacy|null,seq:number,legacyWriter=id,anchor:DurableAnchor|null=null){this.identity=identity;this.room=room;this.id=id;this.legacyWriter=legacyWriter;this.anchor=anchor;this.claimed=claimed;this.backend=backend;this.legacy=legacy;this.lastSeq=seq;}
 dispose(){this.active=false;}
 async save(state:CoopSnapshot):Promise<WorldWriteStatus|null>{
  if(!this.active||this.pending||!Number.isSafeInteger(state.seq)||state.seq<=this.lastSeq||state.seed!==this.identity.seed||state.round!==this.identity.round||state.mode!==this.identity.mode||state.level_id!==this.identity.level)return null;
  let raw:string;try{raw=JSON.stringify(state);}catch{return "unavailable";}
  if(raw.length>MAX_SNAPSHOT_CHARS)return "unavailable";
  this.pending=true;
  const copy={state,raw};let durable=false;
  try{
   if(this.claimed){
    try{
     const committed=await this.backend(this.identity.owner,current=>{
      if(!this.active)return {value:null};
      const r=recordShape(current);
      if(!r||!sameIdentity(r,this.identity)||r.writer!==this.id||r.seq>=state.seq)return {value:false};
      return {value:true,write:makeRecord(this.identity,this.id,copy)};
     });
     if(committed===null)return null;
     if(!committed){this.active=false;return "superseded";}
     durable=true;this.anchor={seq:state.seq,raw};
    }catch{/* the prior durable record is retained by the transaction */}
   }
   if(!this.active)return null;
   const session=writeLegacy(this.legacy,this.room,this.legacyWriter,copy,this.anchor);
   if(durable||session){this.lastSeq=state.seq;pruneLegacyCoopWorld(this.room,false,this.legacy);}
   return durable?"durable":session?"session-only":"unavailable";
  }finally{this.pending=false;}
 }
}
type PrepareOptions={owner:string;room:CoopRoom;engine:CoopEngine;mustRestore:boolean;writerId?:string;legacy?:Legacy|null;backend?:WorldBackend;stillCurrent?:()=>boolean};
export async function prepareHostWorld({owner,room,engine,mustRestore,writerId=crypto.randomUUID(),legacy=browserLegacy(),backend=transactCoopWorld,stillCurrent=()=>true}:PrepareOptions):Promise<Prepared>{
 if(owner!==room.host_id||room.status!=="playing"||room.round<1)return {kind:"superseded"};
 const identity=worldIdentity(owner,room),tab=currentLegacy(room,legacy,engine);
 let chosen:Verified|null=null,restored=false,claimed=false;
 const chooseInitial=()=>{
  if(tab.copy){restored=true;return tab.copy;}
  if(mustRestore)return null;
  const state=engine.snapshot();return {state,raw:JSON.stringify(state)};
 };
 try{
  const result=await backend(owner,current=>{
   if(!stillCurrent())return {value:"superseded" as const};
   const r=recordShape(current);
   // An older async mount must never replace a newer acknowledged round.
   if(r&&r.owner===owner&&r.roomId===room.id&&(r.round>room.round||r.round===room.round&&r.seed!==room.seed))return {value:"superseded" as const};
   const stored=r&&sameIdentity(r,identity)?decode(r.raw,engine):null;
   if(stored&&r&&stored.state.seq===r.seq){
    chosen=stored;restored=true;
    // The local compatibility copy may be a newer checkpoint from this very
    // writer when its last durable transaction failed. Never merge branches.
    if(tab.copy&&tab.copy.state.seq>stored.state.seq){
     if(tab.proof?.writer!==r.writer||tab.proof.anchor?.seq!==r.seq||tab.proof.anchor.raw!==r.raw)return {value:"conflict" as const};
     chosen=tab.copy;
    }else if(tab.copy&&tab.copy.state.seq===stored.state.seq&&tab.copy.raw!==stored.raw)return {value:"conflict" as const};
   }else chosen=chooseInitial();
   if(!chosen)return {value:"missing" as const};
   return {value:"ready" as const,write:makeRecord(identity,writerId,chosen)};
  });
  if(result!=="ready")return {kind:result};
  claimed=true;
 }catch{
  // Reading/committing may fail on private mode, low space or a policy denial.
  // Never claim durability; keep the exact valid copy read before the failure.
  if(!stillCurrent())return {kind:"superseded"};
  if(mustRestore||restored){
   // If the transaction already read a newer durable copy but could not
   // claim it, never silently retreat to an older compatibility snapshot.
   const attempted=chosen as Verified|null;
   if(attempted&&tab.copy&&attempted.raw!==tab.copy.raw)return {kind:"conflict"};
   chosen=tab.copy;restored=!!chosen;
  }else chosen??=chooseInitial();
 }
 if(!stillCurrent())return {kind:"superseded"};
 if(!chosen)return {kind:"missing"};
 // While the durable store is denied, keep the last proven durable writer
 // lineage across same-tab reloads. A fresh unclaimed id breaks that proof and
 // could select an older durable world when access returns.
 const oldProof=!claimed&&chosen===tab.copy?tab.proof:null;
 const legacyWriter=oldProof?.writer??writerId;
 const anchor=claimed?{seq:chosen.state.seq,raw:chosen.raw}:oldProof?.anchor??null;
 const session=writeLegacy(legacy,room,legacyWriter,chosen,anchor);
 if(claimed||session)pruneLegacyCoopWorld(room,false,legacy);
 const writer=new HostWorldWriter(identity,room,writerId,claimed,backend,legacy,chosen.state.seq,legacyWriter,anchor);
 return {kind:"ready",state:chosen.state,writer,status:claimed?"durable":session?"session-only":"unavailable",restored};
}
/** A normal, server-confirmed closed room cannot be resumed. Do not clear on
 * a failed leave, another account, or a stale cleanup from an older round. */
export async function retireClosedCoopWorld(owner:string,room:CoopRoom,backend:WorldBackend=transactCoopWorld){
 if(room.status!=="closed"||owner!==room.host_id)return;
 try{await backend(owner,current=>{
  const r=recordShape(current);
  return r&&r.owner===owner&&r.roomId===room.id&&r.round<=room.round?{value:true,write:null}:{value:false};
 });pruneLegacyCoopWorld(room,true);}
 catch{/* Keep both previous copies on any uncertain cleanup. */}
}
