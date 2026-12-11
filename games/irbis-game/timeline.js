"use strict";

window.IrbisTimeline = (() => {
  const SVG="http://www.w3.org/2000/svg";
  const W=1280, H=720;
  const paths=new Map();
  const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
  const mix=(from,to,p)=>from+(to-from)*p;
  const numeric=/[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?/g;
  const points=/[MLCQAZ]|[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?/gi;
  const cycles=effect=>effect.repeat===-1?Infinity:Math.max(1,effect.repeat??1);
  const cycleDuration=effect=>effect.duration*(effect.reverse?2:1);
  const duration=effect=>cycleDuration(effect)*cycles(effect);

  function motion(raw) {
    if(paths.has(raw))return paths.get(raw);
    const node=document.createElementNS(SVG,"path");
    let coordinate=0;
    const data=(raw.match(points)??[]).filter(x=>x.toUpperCase()!=="E").map(token=>{
      if(/^[a-z]$/i.test(token)){coordinate=0;return token;}
      const mult=coordinate++%2===0 ? W : H;
      return +(Number(token)*mult).toFixed(4);
    }).join(" ");
    node.setAttribute("d",data);
    const length=node.getTotalLength();
    const track={node,length};
    paths.set(raw,track);
    return track;
  }
  function time(effect,elapsed) {
    if(elapsed<0)return null;
    const cycle=cycleDuration(effect);
    const ended=elapsed>=cycle*cycles(effect);
    if(ended && !effect.hold)return null;
    let p;
    if(ended)p=effect.reverse?0:1;
    else {
      p=(elapsed%cycle)/effect.duration;
      if(effect.reverse && p>1)p=2-p;
    }
    const accelerate=effect.accel??0, decelerate=effect.decel??0;
    const speed=1/(1-(accelerate+decelerate)/2);
    if(p<accelerate)return speed*p*p/(2*accelerate);
    if(p>1-decelerate)return 1-speed*(1-p)*(1-p)/(2*decelerate);
    return clamp(speed*(p-accelerate/2));
  }
  function formula(raw,variables) {
    const s=String(raw??0).replace(/#/g,"").replace(/\s/g,"");
    if(Object.hasOwn(variables,s))return variables[s];
    if(Number.isFinite(Number(s)))return Number(s);
    const match=s.match(/^(ppt_[xywh])([+\-*/])([-+\d.eE]+)$/);
    if(!match)return 0;
    const x=variables[match[1]], y=Number(match[3]);
    switch(match[2]) {
      case "+":return x+y;
      case "-":return x-y;
      case "*":return x*y;
      case "/":return y?x/y:0;
    }
  }
  function keyframe(e,p,vars) {
    const keys=e.keys;
    const i=keys.findIndex(([pos])=>pos>p);
    if(i===-1)return e.calcmode==="discrete"?keys.at(-1)?.[1]:formula(keys.at(-1)?.[1],vars);
    if(i===0)return e.calcmode==="discrete"?keys[0][1]:formula(keys[0][1],vars);
    const [a,from]=keys[i-1], [b,to]=keys[i];
    return e.calcmode==="discrete"?from:mix(formula(from,vars),formula(to,vars),(p-a)/(b-a));
  }
  const rgb=color=>{
    if(/^#?[0-9a-f]{6}$/i.test(color??"")){
      const c=color.replace("#","");
      return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16));
    }
    return [128,128,128];
  };
  function shade(value,to,p) {
    const a=rgb(value),b=rgb(to);
    return "rgb("+a.map((n,i)=>Math.round(mix(n,b[i],p))).join(",")+")";
  }
  function play(frame,state,e,p) {
    const {w,h,cx,cy}=frame.geom;
    switch(e.type) {
      case "animRot":
        if(e.attr.startsWith("3d."))state.modelAngle+=Number(e.by)*p/60000;
        else state.angle+=Number(e.by)*p/60000;
        break;
      case "animMotion":{
        const path=motion(e.path);
        const pt=path.node.getPointAtLength(path.length*p);
        state.x+=pt.x;
        state.y+=pt.y;
        break;
      }
      case "set":
        if(e.attr==="style.visibility")state.visible=e.to==="visible";
        break;
      case "animEffect":
        state.opacity*=e.transition==="in" ? p : 1-p;
        break;
      case "animScale":
        state.sx*=mix(1,Number(e.by?.x??100000)/100000,p);
        state.sy*=mix(1,Number(e.by?.y??100000)/100000,p);
        break;
      case "animClr":{
        if(e.to) state[e.attr==="stroke.color"?"stroke":"fill"]=shade(frame.sourceFill,e.to,p);
        else if(e.hsl) state.hue=e.hsl[0]*p;
        break;
      }
      case "anim":{
        if(!e.keys.length)break;
        const v=keyframe(e,p,{ppt_x:cx/W,ppt_y:cy/H,ppt_w:w/W,ppt_h:h/H});
        if(e.attr==="style.visibility")state.visible=v==="visible";
        if(e.attr==="ppt_x")state.x+=v*W-cx;
        if(e.attr==="ppt_y")state.y+=v*H-cy;
        if(e.attr==="ppt_w" && w)state.sx*=v*W/w;
        if(e.attr==="ppt_h" && h)state.sy*=v*H/h;
        if(e.attr==="3d.view.rotation.y")state.modelAngle+=v;
        if(e.attr.startsWith("3d.object.scale."))state.modelScale=v;
        break;
      }
    }
  }
  function evaluate(frame,tracks,now) {
    const state={x:0,y:0,sx:1,sy:1,angle:0,modelAngle:0,modelScale:1,opacity:1,visible:!frame.hidden};
    for(const entry of tracks) {
      const p=time(entry.effect,now-entry.at-entry.effect.start);
      if(p!==null)play(frame,state,entry.effect,p);
    }
    return state;
  }
  return {evaluate, motion, duration};
})();
