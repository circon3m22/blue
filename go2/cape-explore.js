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
    // Leave the native resort itself unchanged; the side trail joins its
    // western edge, then winds across the original headland's contours.
    if(approaches.some(a=>a.fade(x,z)>0&&nearPath(x,z,a)?.d<2.8+pad))return true;
    return zones().some(c=>c.reserved?.(x,z,pad));
  }
  function title(x,z){for(const c of zones()){const label=c.title?.(x,z);if(label)return label}return ''}
  function floorAt(x,z,base,actor){
    for(const c of zones()){
      const y=c.floor?.(x,z,base,actor);
      if(Number.isFinite(y))base=y;
    }
    return base;
  }
  function contact(p){for(const c of zones())c.contact?.(p)}
  function inside(p){return !!p&&zones().some(c=>c.inside?.(p.x,p.z,p.y))}
  function scan(b,w,h,x0,z0,step,fn){
    const [xa,xb,za,zb]=b;
    for(let j=max(1,floor((za-z0)/step));j<=min(h-2,ceil((zb-z0)/step));j++)
      for(let i=max(1,floor((xa-x0)/step));i<=min(w-2,ceil((xb-x0)/step));i++){
        const x=x0+i*step,z=z0+j*step;
        if(x>=xa&&x<=xb&&z>=za&&z<=zb)fn(i+j*w,x,z);
      }
  }
  function sculpt(cn,dunes,w,h,x0,z0,step,protect=()=>false){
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
    const updates=zones().map(c=>c.build?.(T,scene,art,ground)).filter(u=>typeof u==="function");
    return (p,cam,t,walking,claimed)=>{for(const update of updates)update(p,cam,t,walking,claimed)};
  }
  function nearbyReward(p,claimed,ground){
    if(!p||![p.x,p.y,p.z].every(Number.isFinite))return null;
    for(const l of landmarks()){
      if(claimed(l.id)||hypot(p.x-l.x,p.z-l.z)>(l.radius??1.55))continue;
      const y=ground(l.x,l.z);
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
  return {entry,landmarks,reserved,title,floorAt,contact,inside,sculpt,paint,route,build,nearbyReward,grant,westApproach,eastApproach};
})();
