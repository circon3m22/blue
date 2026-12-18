/** The winter chapter and sandbox have their own stores: never mutate them here. */
export const islandKey='knopik-snow-campaign-v1';
type Envelope={schemaVersion:1,mission:unknown,combat:unknown,notes:string[]};
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
const unpack=(raw:string|null,valid:(m:unknown)=>boolean):Envelope|null=>{
 if(!raw||raw.length>64000)return null;
 try{const x=JSON.parse(raw);return x?.schemaVersion===1&&valid(x.mission)?{schemaVersion:1,mission:x.mission,combat:x.combat,notes:Array.isArray(x.notes)?x.notes.filter((n:unknown)=>typeof n==='string'&&n.length<=100).slice(0,128):[]}:null;}catch{return null;}
};
export function campaignStore(storage:()=>StorageLike,valid:(m:unknown)=>boolean){
 let previous:string|null=null,warning='',readonly=false,initial:Envelope|null=null;
 try{previous=storage().getItem(islandKey);initial=unpack(previous,valid);if(previous!==null&&!initial){warning='Старое сохранение не распознано. Оно останется нетронутым.';readonly=true;}}catch{warning='Сохранение недоступно: прогресс останется в этой вкладке.';readonly=true;}
 return {initial,get warning(){return warning},write(mission:unknown,combat:unknown,notes:string[]){
   if(readonly||!valid(mission))return false;
   try{const db=storage();if(db.getItem(islandKey)!==previous){warning='Другая вкладка изменила сохранение. Перезагрузите страницу, чтобы продолжить с него.';readonly=true;return false;}
    const next=JSON.stringify({schemaVersion:1,mission,combat,notes});if(previous!==next)db.setItem(islandKey,next);previous=next;return true;
   }catch{warning='Не удалось сохранить на устройстве. Игра продолжится в этой вкладке.';readonly=true;return false;}
 }};
}
export function islandRoute(hash:string,save:boolean,crossed:boolean,session=false){return hash!=='#beach'&&hash!=='#snow'&&(hash==='#island'?(save||crossed||session):save);}
