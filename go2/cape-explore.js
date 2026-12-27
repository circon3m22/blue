// Shared native land/treasure bridge for the two optional southern capes.
// World coordinates are metres; everything else (walkers, inventory, atlas)
// continues to use the original game systems.
globalThis.CapeExplore=(()=>{
  const {min,max,hypot,floor,ceil,abs}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const westApproach=Object.freeze([[1015,2542,2.7],[1003,2552,4.0],[991,2571,5.2],
    [984,2594,7.0],[976,2616,9.0],[970,2637,10.8],[966,2654,9.7],[962.5,2667.7,9.3]]);
  const eastApproach=Object.freeze([[1254.7,2577,2.2],[1262,2578,3.0],[1270,2578,3.8]]);
  const approaches=[
    {line:westApproach,b:[955,1021,2536,2674],fade:(x,z)=>ease((1015-x)/3.2)*ease((2674-z)/7)},
    {line:eastApproach,b:[1254.7,1276,2570,2585],fade:(x,z)=>ease((x-1254.7)/3.2)*ease((1276-x)/6)}
  ];
  const west=()=>typeof CapeWest!=="undefined"?CapeWest:globalThis.CapeWest;
  const east=()=>typeof CapeEast!=="undefined"?CapeEast:globalThis.CapeEast;
  const zones=()=>[west(),east()].filter(Boolean);
  function nearPath(x,z,{line,b:bounds}){
    if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return null;
    let best=null;
    for(let i=1;i<line.length;i++){
      const [ax,az,ay]=line[i-1],[bx,bz,by]=line[i];
      const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
      const d=hypot(x-ax-t*dx,z-az-t*dz);
      if(!best||d<best.d)best={d,y:ay+(by-ay)*t,i,t};
    }
    return best;
  }
  function entry(side){
    const c=side==='west'?west():east();
    return c?.entry??(side==='west'?[962.3333333333,2669.3333333333]:[1286.6666666667,2642.6666666667]);
  }
  function landmarks(){return zones().flatMap(c=>c.landmarks??[])}
  function reserved(x,z,pad=0){
    if(CapeWilds.reserved(x,z,pad))return true;
    // Leave the native resort itself unchanged; the side trail joins its
    // western edge, then winds across the original headland's contours.
    if(approaches.some(a=>a.fade(x,z)>0&&nearPath(x,z,a)?.d<2.8+pad))return true;
    return zones().some(c=>c.reserved?.(x,z,pad));
  }
  function title(x,z,actor=null){
    const y=actor?.capeLayer==="lower"?actor.y:Number.MAX_VALUE;
    for(const c of zones()){const label=c.title?.(x,z,y);if(label)return label}return ''
  }
  function floorAt(x,z,base,actor){
    for(const c of zones()){
      const y=c.floor?.(x,z,base,actor);
      if(Number.isFinite(y))base=y;
    }
    return base;
  }
  function contact(p){CapeWilds.contact(p);for(const c of zones())c.contact?.(p)}
  const cavity=(x,z)=>west()?.cavity?.(x,z)??null;
  const underground=p=>{
    const q=p?.capeLayer==="lower"?cavity(p.x,p.z):null;
    return !!(q?.covered||q?.portal);
  };
  function inside(p){
    if(!p)return false;
    if(p.capeLayer==="upper")return false;
    if(p.capeLayer==="lower")return !!cavity(p.x,p.z)?.covered;
    return zones().some(c=>c.inside?.(p.x,p.z,p.y));
  }
  function setLayer(p,ground,requested,restore=false){
    if(!p)return "upper";
    const c=west(),q=cavity(p.x,p.z),base=ground(p.x,p.z);
    // Unknown layer is an old save; its original foot height decides which
    // side of the restored terrain the player occupied. A new teleport is
    // always explicitly upper unless it is at the genuine cave threshold.
    const open=!!(q?.covered||q?.portal);
    let layer=requested==="lower"&&open?"lower":requested==="upper"?"upper":
      c?.layer?.(p,base,null)??"upper";
    if(layer==="lower"&&!open)layer="upper";
    p.capeLayer=layer;
    if(restore&&c?.bounds){
      const [x0,x1,z0,z1]=c.bounds;
      if(p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1){
        if(layer==="lower"&&Number.isFinite(q?.floor)){
          const cap=q.covered&&Number.isFinite(q.ceiling)?q.ceiling-1.42:q.floor+1.2;
          p.y=clamp(p.y,q.floor,max(q.floor,cap));
        }else if(Number.isFinite(base)&&base>.5&&p.y<base-.55){
          // A legacy save on an old cut wall that is now solid rock goes on
          // its genuine surface, never into a sealed nonwalkable cell.
          p.y=base;
        }
      }
    }
    return layer;
  }
  function walk(p,before,ground){
    const c=west();if(!c?.cavity||!c.layer)return;
    const base=ground(p.x,p.z),a=cavity(before.x,before.z),b=cavity(p.x,p.z);
    const prior=p.capeLayer==="lower"?"lower":"upper";
    let next=c.layer(p,base,prior);
    // A ground-level entrance, not a projection onto the cave footprint,
    // changes the layer. The roof remains walkable over all covered rooms.
    if(prior==="upper"&&next==="lower"&&!b?.portal)next="upper";
    if(prior==="lower"&&next!=="lower"&&a?.covered&&!a?.portal){
      p.x=before.x;p.z=before.z;next="lower";
    }
    p.capeLayer=next==="lower"?"lower":"upper";
  }
  function jumpLimit(p){
    if(!underground(p))return Infinity;
    const q=cavity(p.x,p.z),ceiling=q?.ceiling??west()?.tunnelCeiling?.(p.x,p.z);
    return q?.covered&&Number.isFinite(q.floor)&&Number.isFinite(ceiling)?max(0,ceiling-q.floor-1.42):Infinity;
  }
  function orbitCamera(p,target,eye,ground=null){
    if(!underground(p))return false;
    const ox=target.x,oy=target.y,oz=target.z,dx=eye.x-ox,dy=eye.y-oy,dz=eye.z-oz;
    function trace(xd,yd,zd){
      const length=hypot(xd,yd,zd),steps=max(1,ceil(length/.14));let reach=0,previous=cavity(p.x,p.z);
      for(let i=1;i<=steps;i++){
        const f=i/steps,x=ox+xd*f,y=oy+yd*f,z=oz+zd*f,q=cavity(x,z);
        if(q?.covered||q?.portal){
          if(q.q>-.12||!Number.isFinite(q.floor)||y<q.floor+.22||
            q.covered&&Number.isFinite(q.ceiling)&&y>q.ceiling-.22)break;
        }else{
          // A camera may look outward through an actual open mouth, but a
          // ray from the buried chamber cannot pass through a side wall.
          if(previous?.covered||!ground||y<ground(x,z)+.36)break;
        }
        previous=q;reach=f;
      }
      return {x:xd,y:yd,z:zd,reach,length,score:reach*length};
    }
    let best=trace(dx,dy,dz);
    // At a bend or a low entrance, an obstructed ray should move a short
    // way along the corridor rather than into the character or solid wall.
    // Keep the requested direction whenever a usable radius is available.
    if(best.score<1.7){
      for(const a of [.38,-.38,.76,-.76,1.3,-1.3,1.9,-1.9,Math.PI]){
        const c=Math.cos(a),s=Math.sin(a),q=trace(dx*c-dz*s,Math.min(.6,dy),dx*s+dz*c);
        q.score-=Math.abs(a)*.14;
        if(q.score>best.score)best=q;
        if(best.score>2.5)break;
      }
    }
    const f=max(.025,best.reach-.018);
    eye.set(ox+best.x*f,oy+best.y*f,oz+best.z*f);
    return true;
  }
  function exteriorOrbit(p,target,eye,ground){
    const b=west()?.bounds;
    if(!b||p.x<b[0]-10||p.x>b[1]+10||p.z<b[2]-10||p.z>b[3]+10)return;
    // At the two cliff mouths the ordinary exterior height-ray can have a
    // coarse gap. Validate the entire view segment against the actual upper
    // terrain and the portal's open lower profile before committing to it.
    target.y=max(target.y,floorAt(p.x,p.z,ground(p.x,p.z),p)+1.12);
    const ox=target.x,oy=target.y,oz=target.z,dx=eye.x-ox,dy=eye.y-oy,dz=eye.z-oz;
    function trace(xd,yd,zd){
      const length=hypot(xd,yd,zd),n=max(1,ceil(length/.13));let reach=0;
      for(let i=1;i<=n;i++){
        const f=i/n,x=ox+xd*f,z=oz+zd*f,y=oy+yd*f,q=cavity(x,z);
        const base=q?.portal&&q.q<-.14?q.floor:ground(x,z);
        if(y<base+.35)break;
        reach=f;
      }
      return {x:xd,y:yd,z:zd,reach,score:reach*length};
    }
    let best=trace(dx,dy,dz);
    if(best.reach>.995)return;
    for(const lift of [1.4,2.8,4.0]){
      const q=trace(dx,dy+lift,dz);q.score-=lift*.28;
      if(q.score>best.score)best=q;
      if(q.reach>.995)break;
    }
    const f=max(.04,best.reach-.015);eye.set(ox+best.x*f,oy+best.y*f,oz+best.z*f);
  }
  function cutContext(p,cam){
    if(!cam?.isOrthographicCamera||!inside(p))return null;
    const m=cam.matrixWorld?.elements,dy=m?.[9]??(cam.position.y-p.y);
    if(!Number.isFinite(dy)||abs(dy)<.1)return null;
    return {x:p.x,y:p.y,z:p.z,sx:(m?.[8]??(cam.position.x-p.x))/dy,
      sz:(m?.[10]??(cam.position.z-p.z))/dy};
  }
  function hideUpper(cut,x,y,z,h=0,r=.6){
    if(!cut||abs(x-cut.x)>32+h||abs(z-cut.z)>32+h||y+h<cut.y+.65)return false;
    const root=cavity(x,z);
    if(root?.covered&&y>=root.ceiling-.22)return true;
    // At the original tilted overhead angle, a tall crown rooted outside a
    // cut tile can still cast a silhouette directly across the lower tunnel.
    // Trace its projected footprint to the active floor, not merely its root.
    for(const f of [.15,.57,.91]){
      const dy=y+h*f-cut.y;
      if(dy<.65)continue;
      const a=x-dy*cut.sx,b=z-dy*cut.sz;
      if(hypot(a-cut.x,b-cut.z)<2.7+r)return true;
      if(cavity(a,b)?.covered)return true;
      if(r>.5&&(cavity(a+r,b)?.covered||cavity(a-r,b)?.covered||
        cavity(a,b+r)?.covered||cavity(a,b-r)?.covered))return true;
    }
    return false;
  }
  function scan(b,w,h,x0,z0,step,fn){
    const [xa,xb,za,zb]=b;
    for(let j=max(1,floor((za-z0)/step));j<=min(h-2,ceil((zb-z0)/step));j++)
      for(let i=max(1,floor((xa-x0)/step));i<=min(w-2,ceil((xb-x0)/step));i++){
        const x=x0+i*step,z=z0+j*step;
        if(x>=xa&&x<=xb&&z>=za&&z<=zb)fn(i+j*w,x,z);
      }
  }
  function sculpt(cn,dunes,w,h,x0,z0,step,protect=()=>false){
    for(const b of CapeWilds.fields)scan(b,w,h,x0,z0,step,(k,x,z)=>{
      if(!protect(x,z,k))cn[k]=CapeWilds.grade(x,z,cn[k]);
    });
    // Connect the cave to the playable bay without relocating the bay, its
    // furniture, stream, landing or bridge. Author the gentle trail first.
    for(const a of approaches)scan(a.b,w,h,x0,z0,step,(k,x,z)=>{
      if(protect(x,z,k))return;
      const p=nearPath(x,z,a);
      if(!p||p.d>=6.8)return;
      const fade=a.fade(x,z)*ease((6.8-p.d)/3.8);
      cn[k]+=(p.y-cn[k])*fade;
      dunes[k]=Math.round(dunes[k]*(1-fade));
    });
    for(const c of zones()){
      if(!c.bounds||!c.sculpt)continue;
      scan(c.bounds,w,h,x0,z0,step,(k,x,z)=>{
        if(protect(x,z,k))return;
        const old=cn[k],v=c.sculpt(x,z,old);
        if(Number.isFinite(v)){cn[k]=v;if(c.reserved?.(x,z,0))dunes[k]=0}
      });
    }
  }
  function paint(pixels,surface,cn,x0,z0,step,w,h){
    for(const b of CapeWilds.fields)scan(b,w,h,x0,z0,step,(k,x,z)=>CapeWilds.paint(pixels,cn,k,x,z,w,step));
    for(const path of approaches)scan(path.b,w,h,x0,z0,step,(k,x,z)=>{
      if(cn[k]<.5)return;
      const p=nearPath(x,z,path);
      if(!p||p.d>2.9)return;
      const a=ease((2.9-p.d)/1.2)*path.fade(x,z)*.84;
      const shade=.91+.08*Math.sin(x*1.35+z*.44);
      const ink=[175,145,108];
      for(let i=0;i<3;i++)pixels[4*k+i]+=(ink[i]*shade-pixels[4*k+i])*a;
      surface[4*k+3]=max(surface[4*k+3],Math.round(225*a));
    });
    for(const c of zones())c.paint?.(pixels,surface,cn,x0,z0,step,w,h);
  }
  const route=()=>[westApproach,eastApproach,...zones().flatMap(c=>c.routes??(c.route?[c.route]:c.path?[c.path,...(c.grotto?[c.grotto]:[])]:[]))].map(points=>points.map(([x,z])=>[x,z]));
  function build(T,scene,art,ground){
    CapeWilds.reset();
    const updates=[...zones(),CapeWilds].map(c=>c.build?.(T,scene,art,ground)).filter(u=>typeof u==="function");
    return (p,cam,t,walking,claimed)=>{for(const update of updates)update(p,cam,t,walking,claimed)};
  }
  function nearbyReward(p,claimed,ground){
    if(!p||![p.x,p.y,p.z].every(Number.isFinite))return null;
    for(const l of landmarks()){
      if(claimed(l.id)||hypot(p.x-l.x,p.z-l.z)>(l.radius??1.55))continue;
      const q=String(l.id).startsWith("west-")?cavity(l.x,l.z):null;
      if(q?.covered&&!underground(p))continue;
      const y=(q?.covered||q?.portal)&&Number.isFinite(q.floor)?q.floor:ground(l.x,l.z);
      if(Number.isFinite(y)&&abs(p.y-y)<(l.heightTolerance??1.25))return l;
    }
    return null;
  }
  function grant(l,claims,loot){
    // Mutate both collections together so the caller can write its single
    // native journal transaction. Revisited landmarks never duplicate loot.
    if(!l||claims.has(l.id)||!['Дублон','Перо','Янтарь'].includes(l.loot)||!Number.isInteger(l.count)||l.count<1||l.count>10)return false;
    claims.add(l.id);loot[l.loot]=(Number(loot[l.loot])||0)+l.count;
    return true;
  }
  return {entry,landmarks,reserved,title,floorAt,contact,cavity,underground,inside,setLayer,walk,jumpLimit,orbitCamera,exteriorOrbit,cutContext,hideUpper,sculpt,paint,route,build,nearbyReward,grant,westApproach,eastApproach};
})();
