"use client";
import {useEffect,useSyncExternalStore} from "react";
import {startInstallSupport} from "./game-install";
import {verifyLauncherPack} from "./launcher-offline-status";
const basePath=process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/,"")??"";
export type PackStatus={state:"checking"|"downloading"|"ready"|"error"|"unsupported";completed:number;total:number;bytes:number;totalBytes:number};
const launcherBuild=process.env.NEXT_PUBLIC_BLUE_LAUNCHER==="true";
const initial:PackStatus={state:"checking",completed:0,total:0,bytes:0,totalBytes:0};
let current=initial,started=false;
let packWorker:ServiceWorker|null=null;
const listeners=new Set<()=>void>();
function publish(next:PackStatus){current=next;listeners.forEach(listener=>listener());}
function subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export function useOfflinePack(){return useSyncExternalStore(subscribe,()=>current,()=>initial);}
async function registerPack(){
 try{
  const registration=await navigator.serviceWorker.register(`${basePath}/sw.js`,{updateViaCache:"none"});
  const ask=()=>{
   // An older controller must not mask a new pack that is still downloading.
   packWorker=registration.installing??registration.waiting??registration.active;
   packWorker?.postMessage({type:"KNOPIK_OFFLINE_STATUS"});
  };
  ask();registration.addEventListener("updatefound",ask,{once:true});
 }catch{if(current.state!=="ready")publish({...initial,state:"error"});}
}
export function retryOfflinePack(){
 if(launcherBuild){void checkLauncherPack();return;}
 if(!("serviceWorker" in navigator))return;
 publish(initial);void registerPack();
}
let verification=0;
async function checkLauncherPack(){
 const attempt=++verification;
 const worker=navigator.serviceWorker?.controller;
 const workerPath=basePath.replace(/\/games\/knopik-go$/,"")+"/sw.js";
 publish(initial);
 const ready=await verifyLauncherPack(worker,new URL(workerPath,location.origin).href);
 if(attempt!==verification||worker!==navigator.serviceWorker?.controller)return;
 publish({...initial,state:ready?"ready":"error"});
}
function start(){
 if(started)return;started=true;
 if(launcherBuild){
  const check=()=>{void checkLauncherPack();};
  navigator.serviceWorker?.addEventListener("controllerchange",check);
  window.addEventListener("pageshow",check);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
  check();
  return;
 }
 if(process.env.NODE_ENV!=="production"){publish({...initial,state:"unsupported"});return;}
 if(!("serviceWorker" in navigator)){publish({...initial,state:"unsupported"});return;}
 navigator.serviceWorker.addEventListener("message",event=>{if(event.data?.type==="KNOPIK_OFFLINE"&&(!packWorker||event.source===packWorker))publish(event.data);});
 const ask=()=>navigator.serviceWorker.controller?.postMessage({type:"KNOPIK_OFFLINE_STATUS"});
 navigator.serviceWorker.addEventListener("controllerchange",()=>{
   packWorker=navigator.serviceWorker.controller;
   ask();
 });
 void registerPack();window.addEventListener("online",()=>{void registerPack();});
}
export function OfflineSupport(){useEffect(()=>{if(!launcherBuild)startInstallSupport();start();},[]);return null;}
export function OfflineDownloadStatus(){
 const status=useOfflinePack();
 useEffect(()=>{if(launcherBuild)void checkLauncherPack();},[]);
 if(launcherBuild)return <section className="offline-download" aria-live="polite">
  <strong>Игра без интернета</strong>
  <span>{status.state==="ready"?"BLUE подтвердил установку ✓":status.state==="error"?"Не удалось подтвердить, что файлы доступны без сети. Проверь установку в BLUE Launcher.":"Проверяем установку в BLUE…"}</span>
  <small>Для первого входа, кооператива и синхронизации нужен интернет.</small>
 </section>;
 const percentage=status.totalBytes?Math.min(100,Math.floor(status.bytes/status.totalBytes*100)):0;
 return <section className="offline-download" aria-live="polite"><strong>Игра без интернета</strong><span>{status.state==="ready"?"Всё скачано ✓ Можно играть без сети":status.state==="downloading"?`Скачивание ${percentage}% · ${(status.bytes/1048576).toFixed(1)} / ${(status.totalBytes/1048576).toFixed(1)} МБ`:status.state==="error"?"Нужен интернет, чтобы закончить скачивание":status.state==="unsupported"?"Этот браузер не поддерживает офлайн-приложения":"Подготовка игры для телефона…"}</span>{status.state==="downloading"&&<progress value={percentage} max={100}/>}<small>Первый вход — с интернетом. Прогресс хранится на этом устройстве и синхронизируется при подключении.</small></section>;
}
