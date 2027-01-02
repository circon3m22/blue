import type {CoopPacket} from "./coop-session.ts";
/** Optional protocol-7 extension, no world import from the guest. The resumed
 * host stays paused until the admitted peer confirms a state it actually sent.
 * Old clients ignore the extension; they can explicitly restart in the lobby. */
export type CoopRestoreMark={nonce:string;seed:number;phase:"waiting"|"ready"};
const validNonce=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f-]{36}$/i.test(s);
export function readRestoreMark(value:unknown,seed:number):CoopRestoreMark|null{
 if(!value||typeof value!=="object")return null;
 const m=value as CoopRestoreMark;
 return validNonce(m.nonce)&&m.seed===seed&&(m.phase==="waiting"||m.phase==="ready")?{nonce:m.nonce,seed:m.seed,phase:m.phase}:null;
}
export class HostRestoreGate{
 private sentSeqs=new Set<number>();
 private elapsed=0;
 private lastAt:number|null=null;
 acknowledged=false;
 readonly nonce:string;readonly round:number;readonly seed:number;
 constructor(round:number,seed:number,nonce=crypto.randomUUID()){this.round=round;this.seed=seed;this.nonce=nonce;}
 mark():CoopRestoreMark{return {nonce:this.nonce,seed:this.seed,phase:this.acknowledged?"ready":"waiting"};}
 sent(seq:number){if(this.acknowledged||!Number.isSafeInteger(seq)||seq<1)return;this.sentSeqs.add(seq);if(this.sentSeqs.size>256)this.sentSeqs.delete(this.sentSeqs.values().next().value!);}
 accept(packet:CoopPacket,peerClientId:string){
  if(this.acknowledged||packet.type!=="restore-ack"||packet.round!==this.round||packet.seed!==this.seed||packet.nonce!==this.nonce||!validNonce(peerClientId)||packet.clientId!==peerClientId||!Number.isSafeInteger(packet.seq)||!this.sentSeqs.has(Number(packet.seq)))return false;
  this.acknowledged=true;return true;
 }
 tick(now:number,linked:boolean){if(this.acknowledged){this.lastAt=null;return false;}if(linked&&this.lastAt!==null)this.elapsed+=Math.max(0,Math.min(500,now-this.lastAt));this.lastAt=linked?now:null;return this.elapsed>=10000;}
 retry(){this.elapsed=0;this.lastAt=null;}
}

/** Guest-side control gate. An interrupted earlier host incarnation cannot
 * keep a later legitimate recovery stuck, and its delayed marker cannot
 * re-freeze a room already confirmed by the current host. The state sequence
 * itself is still checked by CoopGame before calling this gate. */
export class GuestRestoreGate{
 pending:string|null=null;
 private completed:string|null=null;
 private retired=new Set<string>();
 private retire(nonce:string|null){if(!nonce)return;this.retired.add(nonce);if(this.retired.size>64)this.retired.delete(this.retired.values().next().value!);}
 private replace(nonce:string){if(this.pending!==nonce)this.retire(this.pending);if(this.completed!==nonce){this.retire(this.completed);this.completed=null;}this.pending=nonce;}
 missing(mark:CoopRestoreMark,stale:boolean){
  if(!stale||this.retired.has(mark.nonce)||mark.nonce===this.completed)return false;
  this.replace(mark.nonce);return true;
 }
 accept(mark:CoopRestoreMark|null):"reject"|"normal"|"waiting"|"ready"{
  if(!mark)return this.pending?"reject":"normal";
  if(this.retired.has(mark.nonce))return "reject";
  if(mark.phase==="waiting"){
   if(this.completed===mark.nonce)return "reject";
   this.replace(mark.nonce);return "waiting";
  }
  if(this.pending&&this.pending!==mark.nonce)return "reject";
  if(this.completed!==mark.nonce)this.retire(this.completed);
  this.pending=null;this.completed=mark.nonce;return "ready";
 }
}
