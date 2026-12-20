"use strict";

window.createIrbisTouchCourse = () => {
  let drag=null, locked=null;
  const flatten=shapes=>shapes.flatMap(o=>[o,...flatten(o.children||[])]);
  const destination=(link,from,last)=>{
    const dest=link?.dest;
    if(Number.isInteger(dest))return dest;
    if(dest==="next")return from+1;
    if(dest==="previous")return from-1;
    if(dest==="end" && from===last-1)return last;
    return null;
  };
  function sourceMap(slides,last,boardLevel,entrances,boardSize){
    const map=new Map();
    for(let i=0;i<slides.length;i++){
      const n=i+1, current=boardLevel(n), entrance=entrances.get(n);
      if(!current && !entrance)continue;
      for(const o of flatten(slides[i].shapes))for(const link of [o.click,o.hover]){
        const to=destination(link,n,last);
        if(to===null || to===n || slides[to-1]?.modeMenu)continue;
        const level=boardLevel(to),g=o.geom;
        if(!level || !slides[to-1]?.hasHover || !g)continue;
        if(entrance!==level && current!==level-1 && !(current===level && to>n))continue;
        if(g.cx<0 || g.cy<0 || g.cx>boardSize.width || g.cy>boardSize.height ||
           g.w>boardSize.width*.8 && g.h>boardSize.height*.8)continue;
        if(!map.has(to))map.set(to,[]);
        map.get(to).push({x:g.cx,y:g.cy,priority:entrance===level?0:current===level-1?1:2});
      }
    }
    for(const points of map.values())points.sort((a,b)=>a.priority-b.priority);
    return map;
  }
  function nearby(anchors,bounds,safe) {
    for(const anchor of anchors){
      for(const radius of [0,12,24,36,52,74,96,124]){
        const count=radius?16:1;
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count;
          const p={x:Math.round(anchor.x+radius*Math.cos(a)),y:Math.round(anchor.y+radius*Math.sin(a))};
          if(p.x<12||p.y<12||p.x>bounds.width-12||p.y>bounds.height-12)continue;
          if(safe(p))return p;
        }
      }
    }
    return null;
  }
  const owns=id=>drag?.id===id;
  function start(id,scene,point){
    if(drag||locked!==null)return false;
    drag={id,scene,point,moved:false}; return true;
  }
  function end(id){
    if(owns(id))drag=null;
    if(locked===id)locked=null;
  }
  function reset(){
    if(drag&&drag.id!=="mouse")locked=drag.id;
    drag=null;
  }
  const releaseLock=()=>{locked=null;};
  function nextScene(scene,preserve){
    if(drag&&preserve)drag.scene=scene;
    else reset();
  }
  return {destination,sourceMap,nearby,owns,start,end,reset,releaseLock,nextScene,current:()=>drag,locked:()=>locked};
};
