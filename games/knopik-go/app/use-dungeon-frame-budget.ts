'use client';
import {useEffect,useRef} from 'react';
import {DungeonFrameBudget} from './dungeon-frame-budget';
import {setSceneQualityCap} from './graphics-quality';
export function useDungeonFrameBudget(active:boolean,desktop:boolean){
 const owner=useRef(Symbol('dungeon-frame-budget'));
 const budget=useRef(new DungeonFrameBudget(false,()=>{}));
 useEffect(()=>{
  if(!active)return;
  const key=owner.current;
  const next=new DungeonFrameBudget(!desktop,cap=>setSceneQualityCap(key,cap));
  budget.current=next;next.start();
  return()=>{budget.current=new DungeonFrameBudget(false,()=>{});setSceneQualityCap(key,null);};
 },[active,desktop]);
 return budget;
}
