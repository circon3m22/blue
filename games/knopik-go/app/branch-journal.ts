/**
 * Client-only durability journal. No game save schema, reward, account or RPC change.
 * A writer is a document visit, not an account. Each revision owns one immutable key.
 * Inherited snapshots stay durable until the exact successor is acknowledged.
 */
export type JournalStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
export type BranchRef = Readonly<{ key: string; stamp?: string; legacyRaw?: string }>;
type Envelope<P> = Readonly<{
  schema: 1;
  owner: string;
  stamp: string;
  pending: P;
  parents: readonly BranchRef[];
  requiresChoice?: boolean;
}>;
export type BranchEntry<P> = Readonly<{
  key: string;
  raw: string;
  ref: BranchRef;
  pending: P | null;
  parents: readonly BranchRef[];
  legacy: boolean;
  requiresChoice: boolean;
}>;
export type BranchScan<P> = {
  all: readonly BranchEntry<P>[];
  leaves: readonly BranchEntry<P>[];
  unavailable: boolean;
  invalid: boolean;
};
export type ArchiveReceipt<P> = Readonly<{ entry: BranchEntry<P>; key: string; raw: string }>;

function randomStamp(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + "-" + Math.random().toString(36).slice(2);
}
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
type Head<P> = { entry: BranchEntry<P>; verified: boolean };
// One in-memory pointer per live writer/account; durable lineage remains the
// authority after a crash. Weak storage identity also isolates test fixtures.
const liveHeads = new WeakMap<JournalStorage, Map<string, Head<unknown>>>();
const refEqual = (a: BranchRef, b: BranchRef): boolean =>
  a.key === b.key && a.stamp === b.stamp && a.legacyRaw === b.legacyRaw;

/** Each game has a distinct saveKey, each identity a distinct namespace. */
export function branchPrefix(saveKey: string, accountId: string): string {
  return saveKey + ":pending:v2:" + encodeURIComponent(accountId) + ":";
}
export function legacyPendingKey(saveKey: string, accountId: string): string {
  return saveKey + ":pending:" + accountId;
}
export function accountLockName(saveKey: string, accountId: string): string {
  return "blue:save-writer:" + saveKey + ":" + encodeURIComponent(accountId);
}

export class BranchJournal<P> {
  readonly prefix: string;
  readonly legacyKey: string;
  readonly ownPrefix: string;
  readonly retirementPrefix: string;
  readonly archivePrefix: string;
  private readonly storage: () => JournalStorage;
  readonly writer: string;
  private readonly decode: (candidate: unknown) => P | null;
  private readonly stamp: () => string;
  constructor(
    storage: () => JournalStorage,
    saveKey: string,
    accountId: string,
    writer: string,
    decode: (candidate: unknown) => P | null,
    stamp: () => string = randomStamp,
  ) {
    this.storage = storage;
    this.writer = writer;
    this.decode = decode;
    this.stamp = stamp;
    this.prefix = branchPrefix(saveKey, accountId);
    this.legacyKey = legacyPendingKey(saveKey, accountId);
    this.ownPrefix = this.prefix + encodeURIComponent(writer) + ":";
    this.retirementPrefix = saveKey + ":retired:v2:" + encodeURIComponent(accountId) + ":";
    this.archivePrefix = saveKey + ":conflict:v2:" + encodeURIComponent(accountId) + ":";
  }
  ownsKey(key: string) { return key === this.legacyKey || key.startsWith(this.prefix); }
  affectsScan(key: string) { return this.ownsKey(key) || key.startsWith(this.retirementPrefix); }
  isOwnKey(key: string) { return key.startsWith(this.ownPrefix); }
  private heads(): Map<string, Head<unknown>> {
    const storage = this.storage();
    let heads=liveHeads.get(storage);
    if(!heads){heads=new Map();liveHeads.set(storage,heads);}
    return heads;
  }
  private head(): Head<P>|undefined { return this.heads().get(this.ownPrefix) as Head<P>|undefined; }
  private setHead(entry:BranchEntry<P>,verified:boolean) { this.heads().set(this.ownPrefix,{entry,verified} as Head<unknown>); }
  isCurrentOwnKey(key:string):boolean { try{return this.head()?.entry.key===key;}catch{return false;} }
  private clearHead(entry:BranchEntry<P>) { if(this.isCurrentOwnKey(entry.key))this.heads().delete(this.ownPrefix); }
  private immutableKey(writer:string,stamp:string) { return this.prefix+encodeURIComponent(writer)+":"+encodeURIComponent(stamp); }
  private isImmutableRef(ref:BranchRef) {
    return typeof ref.stamp==="string" && ref.key.startsWith(this.prefix) && ref.key.slice(this.prefix.length).split(":").length===2 && ref.key.endsWith(":"+encodeURIComponent(ref.stamp));
  }
  private retired(storage:JournalStorage): { exact:Map<string,Set<string>>; choiceWriters:Set<string> } {
    const exact=new Map<string,Set<string>>(),choiceWriters=new Set<string>();
    const add=(key:string,raw:string,choice:boolean)=>{
      if(!this.ownsKey(key))return;
      let values=exact.get(key);if(!values){values=new Set();exact.set(key,values);}values.add(raw);
      if(choice){
        const entry=this.parse(key,raw);
        if(key===this.legacyKey)choiceWriters.add(this.legacyKey);
        else if(this.isImmutableRef(entry.ref))choiceWriters.add(key.slice(0,key.lastIndexOf(":")+1));
      }
    };
    for(let i=0;i<storage.length;i++){
      const key=storage.key(i);if(!key?.startsWith(this.retirementPrefix))continue;
      try{
        const receipt=JSON.parse(storage.getItem(key)??"null");
        if(receipt?.schema===1&&typeof receipt.key==="string"&&typeof receipt.raw==="string")add(receipt.key,receipt.raw,false);
        if(receipt?.schema===2&&Array.isArray(receipt.archives)){
          // One atomic manifest refers only to the complete, verified exact
          // archives of an explicit decision. Do not copy all payloads again.
          const entries=receipt.archives.map((archiveKey:unknown)=>{
            if(typeof archiveKey!=="string"||!archiveKey.startsWith(this.archivePrefix))return null;
            const archive=JSON.parse(storage.getItem(archiveKey)??"null");
            return archive?.schema===1&&typeof archive.originalKey==="string"&&this.ownsKey(archive.originalKey)&&typeof archive.raw==="string"?archive:null;
          });
          // Missing/malformed receipt data cannot authorize selective erasure.
          if(entries.every((entry:unknown)=>entry!==null))for(const entry of entries)add(entry.originalKey,entry.raw,true);
        }
      }catch{/* an unreadable receipt is not evidence that a branch was retired */}
    }
    return {exact,choiceWriters};
  }
  private affectedByChoice(ref:BranchRef,writers:Set<string>):boolean {
    const writer=ref.key===this.legacyKey?this.legacyKey:this.isImmutableRef(ref)?ref.key.slice(0,ref.key.lastIndexOf(":")+1):null;
    return !!writer&&writers.has(writer);
  }
  private withChoice(entry:BranchEntry<P>,writers:Set<string>):BranchEntry<P> {
    if(entry.requiresChoice)return entry;
    // Recovering into a different writer does not shed an unresolved choice
    // if a concurrent explicit decision marks any inherited source version.
    return [entry.ref,...entry.parents].some(ref=>this.affectedByChoice(ref,writers))?{...entry,requiresChoice:true}:entry;
  }
  // Baseline clients had one mutable legacy key. Never delete or overwrite
  // that foreign key. Retire only the exact full raw bytes, even if an old
  // client writes newer bytes between these calls. Ordinary immutable writes
  // need no receipt, and one legacy receipt is reused idempotently.
  private retireExact(key:string,raw:string):boolean {
    try{
      if(!this.ownsKey(key))return false;
      const s=this.storage();if(this.retired(s).exact.get(key)?.has(raw))return true;
      const receiptKey=this.retirementPrefix+this.stamp();
      if(s.getItem(receiptKey)!==null)return false;
      const receipt=JSON.stringify({schema:1,key,raw});s.setItem(receiptKey,receipt);
      return s.getItem(receiptKey)===receipt;
    }catch{return false;}
  }
  private legalRef(r: unknown): r is BranchRef {
    if (!isObject(r) || typeof r.key !== "string" || !this.ownsKey(r.key)) return false;
    return r.key === this.legacyKey
      ? typeof r.legacyRaw === "string" && r.stamp === undefined
      : typeof r.stamp === "string" && !!r.stamp && r.legacyRaw === undefined;
  }
  private parse(key: string, raw: string): BranchEntry<P> {
    const legacy = key === this.legacyKey;
    let pending: P | null = null, parents: BranchRef[] = [], requiresChoice=false;
    let ref: BranchRef = { key, legacyRaw: raw };
    try {
      const value: unknown = JSON.parse(raw);
      if (legacy) pending = this.decode(value);
      else if (isObject(value) && value.schema === 1 && typeof value.owner === "string" &&
          typeof value.stamp === "string" && key === this.immutableKey(value.owner,value.stamp) &&
          value.stamp.length > 0 && (value.requiresChoice===undefined || typeof value.requiresChoice==="boolean") && Array.isArray(value.parents) && value.parents.every(r => this.legalRef(r))) {
        pending = this.decode(value.pending);
        requiresChoice=value.requiresChoice===true;
        ref = { key, stamp: value.stamp };
        parents = value.parents.filter(r => r.key !== key);
        if (parents.length !== value.parents.length) pending = null;
      }
    } catch { /* Preserve malformed/new-version bytes, never sanitize into an empty game. */ }
    return { key, raw, ref, pending, parents, legacy, requiresChoice };
  }
  read(key: string): BranchEntry<P> | null {
    if (!this.ownsKey(key)) return null;
    try {
      const s=this.storage(),raw=s.getItem(key);
      const retired=this.retired(s);
      return raw===null||retired.exact.get(key)?.has(raw)?null:this.withChoice(this.parse(key,raw),retired.choiceWriters);
    } catch { return null; }
  }
  readOwn():BranchEntry<P>|null {
    try{
      const head=this.head(),s=this.storage();
      if(head && s.getItem(head.entry.key)===head.entry.raw){
        const retired=this.retired(s);
        if(!retired.exact.get(head.entry.key)?.has(head.entry.raw)){
          const entry=this.withChoice(head.entry,retired.choiceWriters);
          if(!head.verified||entry!==head.entry)this.setHead(entry,true);return entry;
        }
      }
      const leaves=this.scan().leaves.filter(e=>this.isOwnKey(e.key));
      if(leaves.length===1 && leaves[0].pending){this.setHead(leaves[0],true);return leaves[0];}
      return null;
    }catch{return null;}
  }
  scan(): BranchScan<P> {
    try {
      const s = this.storage();
      const names = new Set<string>();
      for (let i = 0; i < s.length; i++) {
        const key = s.key(i);
        if (key && this.ownsKey(key)) names.add(key);
      }
      // A legacy writer may have created its key after enumeration began.
      names.add(this.legacyKey);
      const retired=this.retired(s);
      const all = [...names].sort().flatMap(key => {
        const raw = s.getItem(key);
        return raw === null || retired.exact.get(key)?.has(raw) ? [] : [this.withChoice(this.parse(key, raw),retired.choiceWriters)];
      });
      const invalid = all.some(entry => entry.pending === null);
      const visiting = new Set<string>(), visited = new Set<string>();
      const cyclic = (entry: BranchEntry<P>): boolean => {
        if (visiting.has(entry.key)) return true;
        if (visited.has(entry.key)) return false;
        visiting.add(entry.key);
        for (const parent of entry.parents) {
          const match = all.find(x => x.pending && refEqual(x.ref, parent));
          if (match && cyclic(match)) return true;
        }
        visiting.delete(entry.key); visited.add(entry.key); return false;
      };
      if (all.some(cyclic)) return { all, leaves: all, unavailable: false, invalid: true };
      const leaves = all.filter(entry => !entry.pending || !all.some(child => child.pending &&
        child.key !== entry.key && child.parents.some(r => refEqual(r, entry.ref))));
      return { all, leaves, unavailable: false, invalid };
    } catch {
      return { all: [], leaves: [], unavailable: true, invalid: true };
    }
  }
  private sameRaw(entry: BranchEntry<P>): boolean {
    try { return this.storage().getItem(entry.key) === entry.raw; }
    catch { return false; }
  }
  private removeRef(ref: BranchRef): boolean {
    if (!this.legalRef(ref)) return false;
    if(!this.isImmutableRef(ref))return typeof ref.legacyRaw==="string"&&this.retireExact(ref.key,ref.legacyRaw);
    try {
      const s = this.storage();
      const raw = s.getItem(ref.key);
      if (raw === null) return true;
      if (!refEqual(this.parse(ref.key, raw).ref, ref)) return false;
      // A correctly authored immutable key will NEVER be rewritten. Even a
      // concurrent newer write uses a different unique key, so removeItem
      // cannot erase a newly saved successor between read and removal.
      s.removeItem(ref.key);
      return s.getItem(ref.key) === null;
    } catch { return false; }
  }
  private persist(pending:P,parents:readonly BranchRef[],requiresChoice=false):BranchEntry<P>|null {
    try {
      if(!this.decode(pending))return null;
      const s=this.storage(),remembered=this.head();
      if(remembered&&!remembered.verified){
        const raw=s.getItem(remembered.entry.key);
        if(raw===remembered.entry.raw)this.setHead(remembered.entry,true);
        else {
          // setItem succeeded but readback was unverified. Do not append
          // unbounded snapshots while readback itself is unavailable.
          if(raw!==null || Array.from({length:s.length},(_,i)=>s.key(i)).includes(remembered.entry.key))return null;
        }
      }
      const previous=this.readOwn();
      if(!previous && remembered?.verified && s.getItem(remembered.entry.key)===null &&
        Array.from({length:s.length},(_,i)=>s.key(i)).includes(remembered.entry.key))return null;
      if(!previous && this.scan().leaves.some(e=>this.isOwnKey(e.key)))return null;
      const currentHead=this.head();
      // A different tab can make an explicit decision before its storage
      // event reaches us. A missing formerly verified head must not turn a
      // subsequent write into an automatically recovered branch.
      const refs=[...parents,...(previous?[...previous.parents,previous.ref]:[])];
      const writers=this.retired(s).choiceWriters;
      const choice=requiresChoice||!!previous?.requiresChoice||(!previous&&!!currentHead?.verified)||writers.has(this.ownPrefix)||refs.some(ref=>this.affectedByChoice(ref,writers));
      const unique=refs.filter((r,i,all)=>this.legalRef(r)&&all.findIndex(q=>refEqual(r,q))===i&&
        // Retain foreign source lineage even if its immutable key vanished:
        // an explicit choice manifest may be written just after this check.
        (!this.isImmutableRef(r)||!this.isOwnKey(r.key)||s.getItem(r.key)!==null));
      const stamp=this.stamp(),key=this.immutableKey(this.writer,stamp);
      if(s.getItem(key)!==null)return null;
      const record:Envelope<P>={schema:1,owner:this.writer,stamp,pending,parents:unique,...(choice?{requiresChoice:true}:{})};
      const raw=JSON.stringify(record),entry=this.parse(key,raw);
      s.setItem(key,raw);
      this.setHead(entry,false);
      if(s.getItem(key)!==raw)return null;
      this.setHead(entry,true);
      // The new snapshot (including lineage and lost-ACK data) is now durable.
      // Compact only our immutable preceding snapshot, never a foreign or
      // unconfirmed branch. On failure it remains covered by exact lineage.
      if(previous)this.removeRef(previous.ref);
      return entry;
    }catch{return null;}
  }
  write(pending:P,requiresChoice=false):BranchEntry<P>|null {
    return this.persist(pending,[],requiresChoice);
  }
  requireChoice(expected:BranchEntry<P>):BranchEntry<P>|null {
    if(!this.isCurrentOwnKey(expected.key)||!expected.pending||!this.sameRaw(expected))return null;
    return expected.requiresChoice?expected:this.persist(expected.pending,expected.parents,true);
  }
  recover(entry:BranchEntry<P>,pending:P):BranchEntry<P>|null {
    if(!entry.pending||!this.ownsKey(entry.key)||!this.sameRaw(entry))return null;
    const own=this.readOwn();
    if(own&&own.key!==entry.key&&!own.parents.some(p=>refEqual(p,entry.ref)))return null;
    return this.persist(pending,[...entry.parents,entry.ref],entry.requiresChoice||!!own?.requiresChoice);
  }
  update(expected:BranchEntry<P>,pending:P):BranchEntry<P>|null {
    if(!this.isCurrentOwnKey(expected.key)||!expected.pending||!this.sameRaw(expected))return null;
    return this.persist(pending,expected.parents,expected.requiresChoice);
  }
  acknowledge(expected:BranchEntry<P>):boolean {
    if(!this.isCurrentOwnKey(expected.key)||!expected.pending||!this.sameRaw(expected))return false;
    // Leave the acknowledged successor as durable lineage if any preceding
    // exact retirement fails. A changed foreign mutable raw is never removed.
    for(const parent of expected.parents){
      if(!this.sameRaw(expected)||!this.removeRef(parent))return false;
    }
    if(!this.sameRaw(expected)||!this.removeRef(expected.ref))return false;
    this.clearHead(expected);return true;
  }
  /** Readable, verified full raw archive; partial success never deletes source. */
  archive(entries: readonly BranchEntry<P>[]): readonly ArchiveReceipt<P>[] | null {
    if (entries.some(e => !this.ownsKey(e.key) || !this.sameRaw(e))) return null;
    const receipts: ArchiveReceipt<P>[] = [];
    try {
      const s = this.storage();
      const archived = new Map<string,{key:string;raw:string}>();
      // Reuse only verified exact prior archives. If a partial write failed
      // before cleanup, Retry must not consume growing quota with duplicates.
      for(let i=0;i<s.length;i++){
        const key=s.key(i);if(!key?.startsWith(this.archivePrefix))continue;
        const raw=s.getItem(key);if(!raw)continue;
        try{
          const value=JSON.parse(raw);
          if(value.schema===1&&typeof value.originalKey==="string"&&typeof value.raw==="string")
            archived.set(JSON.stringify([value.originalKey,value.raw]),{key,raw});
        }catch{/* malformed archives retained, never used as receipts */}
      }
      for (const entry of entries) {
        const existing=archived.get(JSON.stringify([entry.key,entry.raw]));
        if(existing&&s.getItem(existing.key)===existing.raw){receipts.push({entry,...existing});continue;}
        const key = this.archivePrefix + this.stamp();
        if (s.getItem(key) !== null) return null;
        const raw = JSON.stringify({ schema: 1, originalKey: entry.key, archivedAt: Date.now(), raw: entry.raw });
        s.setItem(key, raw);
        if (s.getItem(key) !== raw) return null;
        receipts.push({ entry, key, raw });
      }
      return entries.every(e => this.sameRaw(e)) ? receipts : null;
    } catch { return null; }
  }
  /**
   * Call ONLY after explicit player selection and durable checkpoint.
   * A changed entry is never deleted. Archives stay downloadable/inspectable.
   */
  removeArchived(receipts: readonly ArchiveReceipt<P>[]): boolean {
    try {
      const s = this.storage();
      if (receipts.some(r => {
        if(!r.key.startsWith(this.archivePrefix)||!this.ownsKey(r.entry.key)||s.getItem(r.key)!==r.raw||!this.sameRaw(r.entry))return true;
        try{const a=JSON.parse(r.raw);return a.schema!==1||a.originalKey!==r.entry.key||a.raw!==r.entry.raw;}catch{return true;}
      })) return false;
      // All of this explicit choice becomes visible in one setItem. A crash
      // cannot retire only half the alternatives and silently auto-select the
      // other. The exact archived bytes stay durable; a newer snapshot is
      // never hidden. The writer barrier also protects a still-live visit
      // whose new immutable revision races this choice before its event.
      if(!receipts.length)return true;
      const keys=receipts.map(r=>r.key).sort();
      const manifest=JSON.stringify({schema:2,archives:keys});
      let installed=false;
      for(let i=0;i<s.length;i++){
        const key=s.key(i);if(key?.startsWith(this.retirementPrefix)&&s.getItem(key)===manifest){installed=true;break;}
      }
      if(!installed){
        const key=this.retirementPrefix+this.stamp();if(s.getItem(key)!==null)return false;
        s.setItem(key,manifest);if(s.getItem(key)!==manifest)return false;
      }
      for(const r of receipts) {
        // A new writer may already have compacted this old immutable key.
        // Only the exact immutable record can be physically removed; legacy
        // mutable/unknown keys are only logically retired by the manifest.
        if(this.isImmutableRef(r.entry.ref)){
          this.removeRef(r.entry.ref);this.clearHead(r.entry);
        }
      }
      return true;
    } catch { return false; }
  }
}
export type WriterLease = { state: "held" | "busy" | "unsupported"; release: () => void };
type LockFacade = { request: (name: string, options: { mode: "exclusive"; ifAvailable: true },
  callback: (lock: unknown | null) => Promise<void> | void) => Promise<unknown> };

/** Advisory real Web Lock. Correctness still depends on independent journals. */
export function acquireWriterLease(name: string, locks?: LockFacade): Promise<WriterLease> {
  if (!locks) return Promise.resolve({ state: "unsupported", release() {} });
  return new Promise(resolve => {
    let settled = false;
    const finish = (lease: WriterLease) => { if (!settled) { settled = true; resolve(lease); } };
    try {
      void locks.request(name, { mode: "exclusive", ifAvailable: true }, lock => {
        if (!lock) { finish({ state: "busy", release() {} }); return; }
        let release!: () => void;
        const held = new Promise<void>(r => { release = r; });
        finish({ state: "held", release });
        return held;
      }).catch(() => finish({ state: "unsupported", release() {} }));
    } catch { finish({ state: "unsupported", release() {} }); }
  });
}
