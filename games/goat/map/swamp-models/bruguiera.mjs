// Stylised Bruguiera gymnorhiza, built from lit, solid geometry.
// Botanical cues: https://www.nparks.gov.sg/florafaunaweb/flora/3/2/3260
// and Kew: https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:719532-1
export const spec={
 id:'bruguiera',
 name:'Бругиера',
 description:'Высокая асимметричная крона, сливовая кора, коленчатые корни и огненные чашечки.',
 size:[4.8,6.6,4.6]
}

export function create(THREE,{lod=0,seed=1}={}){
 lod=Math.max(0,Math.min(2,lod|0))
 const modelSeed=(Number(seed)>>>0)^0xa34b6e0d
 let state=modelSeed
 const reseed=key=>{state=modelSeed^Math.imul(key,0x9e3779b1)}
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const r=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)]
 const {PI,sin,cos,hypot}=Math,tau=PI*2
 const root=new THREE.Group()
 root.name=spec.name;root.userData={species:'Bruguiera gymnorhiza',lod,seed}
 const V=(x,y,z)=>[x,y,z]
 const add=(a,b)=>V(a[0]+b[0],a[1]+b[1],a[2]+b[2])
 const sub=(a,b)=>V(a[0]-b[0],a[1]-b[1],a[2]-b[2])
 const scale=(a,k)=>V(a[0]*k,a[1]*k,a[2]*k)
 const lerp=(a,b,t)=>add(a,scale(sub(b,a),t))
 const cross=(a,b)=>V(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const unit=a=>scale(a,1/(hypot(...a)||1))
 const at=(a,d,y,c=[0,0,0])=>add(c,V(cos(a)*d,y,sin(a)*d))
 const mul=(c,v)=>c.map(x=>Math.max(0,Math.min(1,x*v)))
 const rgbCache=new Map()
 const colour=h=>{
   if(!rgbCache.has(h)){const c=new THREE.Color(h);rgbCache.set(h,[c.r,c.g,c.b])}
   return rgbCache.get(h)
 }
 const palette={
  bark:[0x493145,0x563445,0x68404a,0x795044,0x986655].map(colour),
  damp:[0x342939,0x514150,0x635249,0x71604c].map(colour),
  moss:[0x536343,0x687343,0x839052].map(colour),
  shade:[0x1b5248,0x245e50,0x2a6d54,0x2a584b].map(colour),
  leaf:[0x327b54,0x428656,0x438f59,0x4c9d5a,0x539851,0x619956].map(colour),
  sun:[0x78ae55,0x8db858,0xa9c05d,0xc0c465,0x91ad51].map(colour),
  flower:[0x9b304b,0xc23e52,0xe36046,0xff9164,0xffbf78].map(colour)
 }
 function batch(name,slot){return {name,slot,p:[],c:[]}}
 const bark=batch('Bruguiera — кора и коленчатые корни','wood')
 const crown=batch('Bruguiera — объёмные листья','canopy')
 const buds=batch('Bruguiera — красные чашечки','flowers')
 function tri(b,a,c,d,ca,cc=ca,cd=ca){
  b.p.push(...a,...c,...d);b.c.push(...ca,...cc,...cd)
 }
 function outward(b,center,a,c,d,ca,cc=ca,cd=ca){
  if(dot(cross(sub(c,a),sub(d,a)),sub(add(add(a,c),d),scale(center,3)))<0)tri(b,a,d,c,ca,cd,cc)
  else tri(b,a,c,d,ca,cc,cd)
 }
 function tube(b,points,radii,sides,range,seedOffset=0,cap=true){
  const ring=points.map((p,j)=>{
   const tangent=unit(sub(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)]))
   const u=unit(cross(Math.abs(tangent[1])<.87?[0,1,0]:[0,0,1],tangent)),v=cross(tangent,u)
   return Array.from({length:sides},(_,i)=>{
    const a=seedOffset+i*tau/sides
    return add(p,scale(add(scale(u,cos(a)),scale(v,sin(a))),radii[j]*(1+.085*sin(i*2.7+j*.85+seedOffset))))
   })
  })
  for(let j=0;j<ring.length-1;j++){
   const center=lerp(points[j],points[j+1],.5)
   for(let i=0;i<sides;i++){
    const n=(i+1)%sides
    const a=ring[j][i],d=ring[j+1][i],c=ring[j][n],e=ring[j+1][n]
    const lit=.5+.5*dot(unit(sub(lerp(a,c,.5),points[j])),[-.73,.34,.59])
    const col=range[Math.min(range.length-1,Math.floor(lit*range.length))]
    const light=mul(col,.93+j*.045+(i%3)*.035)
    outward(b,center,a,c,d,col,light,light)
    outward(b,center,c,e,d,light,light,col)
   }
  }
  if(cap)for(const edge of [0,ring.length-1]){
   const center=points[edge],neighbor=points[edge===0?1:edge-1]
   for(let i=0;i<sides;i++)outward(b,neighbor,center,ring[edge][i],ring[edge][(i+1)%sides],range[2%range.length])
  }
  return ring
 }
 const lean=r(-.10,.10),twist=r(-.25,.25)
 const trunk=[
  V(0,0,0),V(-.055,.61,.038),V(.045,1.34,.075),V(.16+lean,2.38,-.035),
  V(.31+lean,3.54,-.22),V(.48+lean,4.72,-.39),V(.74+lean,5.51,-.47)
 ]
 const barkRings=lod===2?tube(bark,[trunk[0],trunk[2],trunk[4],trunk[6]],[.44,.233,.103,.015],5,palette.bark,.17):
  tube(bark,trunk,[.45,.335,.245,.201,.137,.075,.015],lod?6:8,palette.bark,.17)
 const fork=[trunk[2],V(-.37,2.36,.063),V(-.58,3.36,.14),V(-.52,4.22,.19)]
 tube(bark,lod===2?[fork[0],fork[3]]:fork,lod===2?[.16,.025]:[.164,.11,.075,.023],lod===0?6:lod===1?5:3,palette.bark,.47)
 // Low flange fins at the trunk and several free-standing knee arches,
 // not Rhizophora-style long aerial stilts.
 const knees=lod===2?[0,2,4,6]:lod===1?[0,1,2,3,4,5,6]:[0,1,2,3,4,5,6,7]
 for(const i of knees){
   reseed(i+1)
   const a=twist+i*tau/8+r(-.20,.20)
   const far=r(1.38,2.16),height=r(.34,.59)
   const bend=a+r(-.24,.24),spread=r(.84,1.09)
   const tip=at(bend,far*spread,0)
   const near=at(a,far*.27,.045)
   const peak=at(a+.037,far*.65,height)
   const points=lod===2?[near,peak,tip]:lod===1?[near,at(a,far*.44,.17),peak,tip]:[near,at(a,far*.44,.17),peak,at(bend,far*.82,height*.72),tip]
   const radii=lod===2?[.098,.091,.052]:lod===1?[.108,.104,.099,.056]:[.112,.108,.103,.089,.056]
   tube(bark,points,radii,lod===0?6:4,palette.damp,a,false)
   if(lod===0&&i!==1&&i!==5){
    const small=at(bend,far*.22,.035,tip)
    tube(bark,[lerp(points[3],tip,.46),at(a-.28,.12,.08,tip),small],[.063,.043,.018],4,palette.damp,a,false)
   }
 }
 reseed(15)
 const flanges=lod<2?5:3
 for(let i=0;i<flanges;i++){
   const a=twist+i*tau/flanges+.14,d=lod===0?r(.43,.88):.62
   const sole=at(a,d,0),uplift=at(a,.247,lod===2?.35:r(.37,.84))
   const l=at(a-.71,.285,.022),right=at(a+.58,.317,.022)
   const c=lerp(uplift,sole,.48);c[1]+=.055
   outward(bark,[0,0,0],uplift,sole,l,palette.bark[2],palette.moss[0],palette.damp[2])
   outward(bark,[0,0,0],uplift,right,sole,palette.bark[3],palette.damp[3],palette.moss[0])
   if(lod===0)outward(bark,[0,0,0],c,sole,lerp(l,sole,.21),palette.bark[4],palette.moss[1],palette.damp[3])
 }
 if(lod===0)for(let i=0;i<38;i++){
   reseed(20+i)
   const level=Math.floor(r(0,4)),side=Math.floor(r(0,8))
   const a=barkRings[level][side],b=barkRings[level][(side+1)%8],d=barkRings[level+1][side]
   const u=sub(b,a),v=sub(d,a)
   const u0=r(.13,.74),v0=r(.13,.78-u0),ru=r(.052,.105),rv=r(.010,.022)
   let n=unit(cross(u,v))
   if(dot(n,sub(a,trunk[level]))<0)n=scale(n,-1)
   const on=(x,y)=>add(a,add(scale(n,.0035),add(scale(u,x),scale(v,y))))
   const ink=pick(i%4?palette.damp:palette.bark.slice(3))
   outward(bark,trunk[level],on(u0-ru,v0),on(u0+ru,v0-rv),on(u0+ru*.24,v0+rv),ink)
 }
 function y(p){return p[1]}
 // Folded leaf blade. Creases read from the side; opposing leaf pairs and
 // fine midrib accents read from above. Each leaf has a real underside.
 function leaf(base,a,len,w,rise,bank,sunlit=false,detail=true){
   const f=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a)),p=(u,v,h)=>add(base,add(scale(f,len*u),add(scale(side,w*v),V(0,h+bank*w*v,0))))
   const mid=p(.46,0,rise*.46+w*.29),l=p(.45,-1,rise*.44),d=p(.52,1,rise*.54),tip=p(1,0,rise),back=p(.5,0,rise*.49-w*.13)
   const under=pick(palette.shade),green=pick(palette.leaf),warm=pick(sunlit?palette.sun:palette.leaf)
   outward(crown,back,base,l,mid,green,green,warm);outward(crown,back,mid,l,tip,warm,green,warm)
   outward(crown,back,base,mid,d,green,warm,green);outward(crown,back,mid,tip,d,warm,warm,green)
   outward(crown,mid,base,back,l,under);outward(crown,mid,l,back,tip,under)
   outward(crown,mid,base,d,back,under);outward(crown,mid,back,d,tip,under)
   if(detail&&sunlit){
    const off=V(0,.009,0),s=scale(side,w*.069)
    const b=add(base,add(scale(f,len*.095),off)),q=add(mid,off),t=add(lerp(mid,tip,.72),off)
    const line=mul(warm,1.16)
    outward(crown,back,b,add(q,s),sub(q,s),line)
    outward(crown,back,add(q,s),t,sub(q,s),line)
   }
 }
 function lobe(p,rx,ry,rz,a,index,sides=8,detail=true){
   const upper=[],lower=[],facets=[]
   for(let i=0;i<sides;i++){
    const t=(i+sin(i*3.1+a)*.14)*tau/sides,irregular=1+r(-.20,.19)
    const x=cos(t)*rx*irregular,z=sin(t)*rz*irregular
    const bend=(x,z,v)=>add(p,V(x*cos(a)-z*sin(a),v,x*sin(a)+z*cos(a)))
    lower.push(bend(x*.79,z*.83,-ry*r(.27,.54)))
    upper.push(bend(x,z,ry*r(.045,.38)))
    facets.push(index%4===0&&i%3===0?pick(palette.sun):pick(palette.leaf))
   }
   const cap=add(p,V(.11*rx,ry,-.13*rz)),under=add(p,V(-.12*rx,-ry*.84,.20*rz))
   for(let i=0;i<sides;i++){
    const n=(i+1)%sides,base=pick(palette.shade),col=facets[i],next=facets[n]
    outward(crown,p,cap,upper[i],upper[n],mul(col,1.18),col,next)
    if(detail){
     outward(crown,p,upper[i],lower[i],upper[n],col,base,next)
     outward(crown,p,lower[i],lower[n],upper[n],base,pick(palette.shade),next)
     outward(crown,p,under,lower[i],lower[n],base)
    }else{
     outward(crown,p,under,upper[n],upper[i],base,col,next)
    }
   }
 }
 // Alternate short and long branches, lift the narrow upper tiers downwind
 // and keep an opening between the outer fronds so the fork is visible.
 const limbs=[
  [V(-.13,2.15,.06),2.72,1.69,3.19,.47,.51],
  [V(.04,2.45,.02),.54,1.35,3.50,.50,.53],
  [V(.23,2.86,-.11),-1.12,1.50,3.69,.55,.49],
  [V(-.37,2.94,.09),2.16,1.12,3.94,.54,.51],
  [V(.27,3.22,-.16),.14,1.21,4.17,.62,.56],
  [V(.36,3.64,-.26),4.18,1.16,4.58,.65,.53],
  [V(.42,4.07,-.32),1.31,1.12,4.89,.63,.51],
  [V(.53,4.48,-.40),2.58,.85,5.12,.53,.45],
  [V(.59,4.78,-.44),.13,.77,5.43,.57,.45],
  [V(.66,5.03,-.48),-1.14,.55,5.65,.50,.43],
  [V(.73,5.25,-.46),.08,.32,5.87,.48,.41]
 ]
 for(let i=0;i<limbs.length;i++){
   if(lod===2&&i===3)continue
   reseed(100+i)
   let [base,a,length,ht,rx,rz]=limbs[i]
   a+=twist+r(-.22,.22);length*=r(.92,1.09);ht+=r(-.13,.13)
   const p=at(a,length,ht-y(base),base);p[0]+=lean
   const tip=at(a,length*.27,.075,p)
   const mid=at(a-.18,length*.61,(ht-y(base))*.42,base)
   if(lod<2||i===0||i===1||i===5||i===8)tube(bark,lod===2?[base,p]:[base,mid,p,tip],lod===2?[.075,.026]:[i<4?.117:.087,.069,.042,.016],lod===0?5:lod===1?4:3,palette.bark,a,lod<2)
   const fullHeight=r(.29,.43)
   lobe(p,rx,fullHeight,rz,a+.37,i,lod===0?9:lod===1?6:5,lod!==2||i===0||i===5||i===9)
   if(lod<2){
    const offset=r(.12,.34),sides=lod===0?6:5
    lobe(at(a+.83,rx*.83,offset,p),rx*.70,fullHeight*.66,rz*.72,a+.31,i+1,sides,lod===0)
    if(lod===0)lobe(at(a-1.17,rx*.66,-.018,p),rx*.64,fullHeight*.57,rz*.57,a-.70,i+2,6,false)
   }
   if(lod<2){
    const bunches=lod===0?5:i%2?1:2
    for(let j=0;j<bunches;j++){
      const b=a+j*tau/bunches+r(-.36,.36)
      const u=at(b,rx*r(.45,.86),r(.23,.41)*fullHeight+.10,p)
      const s=at(b,rx*r(.44,.62),r(.01,.13),u)
      if(lod===0)tube(bark,[u,s],[.025,.012],3,palette.moss,b,false)
      for(const sign of [-1,1]){
       const f=b+sign*r(.52,1.13),L=r(.26,.44),W=r(.078,.132)
       leaf(lerp(u,s,r(.40,.81)),f,L,W,r(-.04,.205),r(-.25,.29),j!==3,lod===0)
       if(lod===0&&j%2===0)leaf(at(b,.066,0,s),f+sign*.17,L*.87,W*.84,r(-.08,.14),r(-.18,.24),i>4||j===0,true)
      }
    }
   }
   if((lod===0&&[0,2,4,6,8].includes(i))||(lod===1&&[2,6].includes(i))){
    const attach=at(a+1.03,rx*.83,.13,p),end=at(a+.22,.14,-.27,attach)
    tube(bark,[attach,lerp(attach,end,.53),end],[.025,.021,.017],4,palette.bark,a,false)
    const petals=lod===0?10:6,f=palette.flower
    const cup=add(end,V(0,-.094,0))
    const small=add(end,V(0,.033,0))
    for(let k=0;k<petals;k++){
      const t=a+k*tau/petals,side=t+tau/(petals*2)
      const neck=at(t,.035,.01,small),p0=at(t,.076,-.023,cup),p1=at(side,.080,-.027,cup),p2=at(t+tau/petals,.076,-.023,cup)
      const point=at(side,.111,r(-.098,-.057),cup)
      outward(buds,cup,neck,p0,p2,f[k%2],f[1],f[2])
      outward(buds,small,p0,p1,point,f[1],f[3],f[2]);outward(buds,small,p1,p2,point,f[2],f[1],f[0])
    }
    const fruit=p[1]>4.2&&lod===0
    if(fruit)tube(buds,[cup,add(cup,V(.025,-.18,.028)),add(cup,V(.045,-.32,.081))],[.038,.036,.012],5,[palette.shade[0],palette.leaf[1],palette.sun[1],palette.flower[4]],a)
   }
 }
 // Crown bridges follow structural branch junctions. Their silhouettes
 // overlap at close range and survive the two lower levels of detail.
 const bridges=[
  [-.57,4.27,.14,.56,.45], [.22,4.24,-.35,.76,.53],
  [.38,4.71,-.30,.64,.58], [.61,5.25,-.36,.63,.51]
 ]
 const bridgesUsed=lod===1?[0,2]:[0,1,2,3]
 for(const i of bridgesUsed){
   reseed(120+i)
   const [x,y,z,rx,rz]=bridges[i]
   lobe(V(x+lean*.7,y+r(-.10,.10),z),rx,.28,rz,twist+i*.37,i+5,lod===0?7:5,false)
 }
 for(const part of [bark,crown,buds]){
   if(part.p.length===0)continue
   for(let i=1;i<part.p.length;i+=3)part.p[i]=Math.max(0,part.p[i])
   const g=new THREE.BufferGeometry()
   g.setAttribute('position',new THREE.Float32BufferAttribute(part.p,3))
   g.setAttribute('color',new THREE.Float32BufferAttribute(part.c,3))
   g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
   const mat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})
   mat.name=part.slot
   const m=new THREE.Mesh(g,mat);m.name=part.name;m.castShadow=true;m.receiveShadow=true
   root.add(m)
 }
 return root
}
