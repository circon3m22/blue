"use client";
import {useState} from "react";
import {useVisibleClock} from "./use-visible-clock";
import {LAB_SOURCES,LAB_MATERIALS,labSourceStatus,type LabSourceId,type LabMaterial,type LaboratoryProgress} from "./laboratory-engine";

// Clock stays inside mounted read-only labels; never invalidates the game world every frame.
export function useLaboratorySourceClock(){
 const [now,setNow]=useState(()=>Date.now());useVisibleClock(()=>setNow(Date.now()),1000);return now;
}
export function labSourceStatusText(status:NonNullable<ReturnType<typeof labSourceStatus>>){
 if(status.state==="full")return "Запас полон";
 if(status.state==="ready")return `Готово · +${status.amount}`;
 const seconds=Math.max(1,Math.ceil(status.remainingMs/1000));return `Через ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
}
export function LaboratorySourceStatus({progress,id,now}:{progress:LaboratoryProgress;id:LabSourceId;now:number}){
 const status=labSourceStatus(progress,id,now);if(!status)return null;
 return <span className="lab-source-state" data-lab-source-state={status.state} data-lab-source={id}>{labSourceStatusText(status)}</span>;
}
export function MaterialSourceStatus({progress,material}:{progress:LaboratoryProgress;material:LabMaterial}){
 const now=useLaboratorySourceClock(),source=LAB_SOURCES.find(s=>s.material===material);
 return source?<LaboratorySourceStatus progress={progress} id={source.id} now={now}/>:null;
}
export function UnavailableSourceNotice({progress,id}:{progress:LaboratoryProgress;id:LabSourceId}){
 const now=useLaboratorySourceClock(),source=LAB_SOURCES.find(s=>s.id===id),status=labSourceStatus(progress,id,now);
 if(!source||!status||status.state==="ready")return null;
 return <div className="neighborhood-harvest-notice" data-unavailable-source={id} role="status">{LAB_MATERIALS[source.material].name} · {labSourceStatusText(status)}</div>;
}
