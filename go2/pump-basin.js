// A small lined forebay beside the existing sluice bridge. Its water is
// independent of the exterior tide / wetlands; opening the pump drains only
// this real walkable pocket and exposes the old maintenance supplies.
globalThis.PumpBasin=(()=>{
  function plan(X,Z,bank){
    const x=X+7.7,z=Z+13.3,front=z+2.35,back=z-2.35,width=5.2,half=width*.5,rampWidth=1.85,rampStart=front,rampEnd=Z+18.62;
    const top=bank+.34*Math.sin(Math.PI*(24+7.7)/48),bed=top-1.08,wet=bed+.89,dry=bed-.08;
    return {x,z,front,back,width,half,rampWidth,rampStart,rampEnd,top,bed,wet,dry,stash:[x,z-.96]};
  }
  function create(X,Z,bank,model){
    const q=plan(X,Z,bank),oak=0x775042,dark=0x3c3b39,stone=0x74776a,brass=0xb57d47,wetInk=0x345f56,mud=0x6a6453;
    const root=model(q.x,q.bed,q.z,"Заводь · насосный отстойник",({box,rod,pole})=>{
      box(mud,0,-.17,0,q.width+.2,.34,4.87);
      for(let j=0;j<7;j++){
        const s=(j%3)*.035;
        box([0x6d6451,0x726856,0x81725b][j%3],(j-3)*.71,.003,-.03,.68,.036,4.47-.08*Math.cos(j));
        for(const k of [-1,1])box(dark,(j-3)*.71,.027,k*1.72,.05,.024,.094);
      }
      const rim=q.wet-q.bed+.2,w=.28;
      for(const s of [-1,1]){
        box(stone,s*(q.half+.11),rim/2-.14,0,w,rim+.28,5.08);
        box(oak,s*(q.half+.11),rim,0,w+.08,.16,5.14);
        box(stone,s*1.81,rim/2-.14,2.38,1.52,rim+.28,w);
        box(oak,s*1.81,rim,2.38,1.55,.16,w+.08);
        for(let i=0;i<5;i++){const a=-1.98+i*.99;pole(dark,s*q.half,rim*.44,a,.12,rim*.94,.12)}
      }
      box(stone,0,rim/2-.14,-2.43,q.width+.54,rim+.28,w);
      box(oak,0,rim,-2.43,q.width+.59,.16,w+.07);
      // A pipe actually connects through the wall; its discoloration and
      // drain slots are visible at the water's former high line.
      rod(dark,[-1.95,.27,-2.37],[-1.95,.27,-1.62],.48);
      pole(brass,-1.95,.27,-1.62,.49,.09,.49,Math.PI/2);
      for(let i=0;i<5;i++)box(dark,1.91,.039,-.88+i*.28,.14,.08,.23);
      box(brass,1.91,.021,-.33,.4,.06,1.51);
      for(let i=0;i<5;i++)box(dark,1.91,.064,-.88+i*.28,.13,.025,.21);
      // Dry rim walk and raised steps blend into the existing plankwork.
      const rise=q.top-q.bed,slope=rise/(q.rampEnd-q.rampStart),angle=Math.atan(slope);
      for(let i=0;i<9;i++){
        const u=(i+.5)/9,L=q.rampEnd-q.rampStart;
        box(i%2?oak:0xa67851,0,rise*u-.065,2.35+L*u,q.rampWidth,.13,L/9+.025,-angle);
      }
      for(const s of [-1,1]){
        const a=[s*(q.rampWidth/2+.03),.65,2.35],b=[s*(q.rampWidth/2+.03),rise+.65,q.rampEnd-q.z];
        rod(oak,a,b,.095);
        pole(oak,s*q.rampWidth/2,.35,2.35,.105,.7,.105);
        pole(oak,s*q.rampWidth/2,rise+.35,q.rampEnd-q.z,.105,.7,.105);
      }
      rod(wetInk,[-2.15,q.wet-q.bed,-2.28],[2.15,q.wet-q.bed,-2.28],.075);
    });
    const water=model(q.x,q.wet,q.z,"Заводь · вода насосной чаши",({box})=>box(0x447f76,0,-.023,0,q.width-.05,.046,4.65));
    water.castShadow=false;water.material=water.material.clone();
    water.material.transparent=true;water.material.opacity=.8;water.material.depthWrite=false;
    const supplies=model(q.stash[0],q.bed,q.stash[1],"Заводь · спасённые припасы",({box,pole})=>{
      box(oak,0,.24,0,.85,.48,.65);for(const s of [-1,1])box(dark,s*.285,.26,0,.09,.54,.67);box(brass,0,.32,.34,.18,.13,.045);
      pole(brass,.24,.63,-.12,.1,.26,.1);box(0xc9a979,-.16,.52,.06,.24,.075,.29,0,.12);
    });
    let complete=false,claimed=false,level=q.wet;
    function tick(done,dt=0,immediate=false,taken=false){
      complete=!!done;claimed=!!taken;
      const target=complete?q.dry:q.wet;
      level=immediate?target:level+Math.sign(target-level)*Math.min(Math.abs(target-level),Math.max(0,dt)*.41);
      water.position.y=level;water.visible=level>q.bed+.018;
      supplies.visible=complete&&!claimed&&level<q.bed+.12;
    }
    function surface(x,z){
      const dx=x-q.x;
      if(Math.abs(dx)<=q.rampWidth/2&&z>=q.rampStart&&z<=q.rampEnd){
        const y=q.bed+(q.top-q.bed)*(z-q.rampStart)/(q.rampEnd-q.rampStart);
        return {id:"board",bed:y,ground:y,floor:y,waterY:level,waterDepth:0,blend:0,onTrail:false};
      }
      if(Math.abs(dx)<q.half&&z>q.back&&z<q.front){
        return {id:"island",bed:q.bed,ground:q.bed,floor:q.bed,waterY:level,waterDepth:Math.max(0,level-q.bed),blend:0,onTrail:false};
      }
      return null;
    }
    // Same wall and ramp footprint as the mesh. The native bridge contact
    // remains intact except the one authored entrance on its north rail.
    function contact(p){
      if(p.y>q.top+.78)return;
      const x=p.x-q.x,z=p.z-q.z;
      const walls=[
        [-q.half-.11,0,.16,2.54,q.wet+.2],[q.half+.11,0,.16,2.54,q.wet+.2],
        [0,-2.43,q.half+.29,.16,q.wet+.2],
        [-1.81,2.38,.76,.16,q.wet+.2],[1.81,2.38,.76,.16,q.wet+.2],
        [-(q.rampWidth/2+.06),(q.rampEnd+q.rampStart)/2-q.z,.07,(q.rampEnd-q.rampStart)/2,q.top+.7],
        [q.rampWidth/2+.06,(q.rampEnd+q.rampStart)/2-q.z,.07,(q.rampEnd-q.rampStart)/2,q.top+.7]
      ];
      for(const [a,b,w,d,top] of walls){
        if(p.y>top+.13)continue;
        const u=p.x-q.x-a,v=p.z-q.z-b,dx=w+.235-Math.abs(u),dz=d+.235-Math.abs(v);
        if(dx>0&&dz>0){if(dx<dz)p.x+=Math.sign(u||1)*dx;else p.z+=Math.sign(v||1)*dz}
      }
    }
    return {root,water,supplies,plan:q,surface,contact,tick,get ready(){return complete&&!claimed&&!water.visible},get position(){return supplies.position},get level(){return level}};
  }
  return {plan,create};
})();
