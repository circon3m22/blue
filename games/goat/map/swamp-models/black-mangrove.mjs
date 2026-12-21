export const spec={
 id:'black-mangrove',name:'Чёрный мангр',species:'Avicennia germinans',
 description:'Тёмная развилка и асимметричная плотная крона с серебристой изнанкой. На иле торчат отдельные дыхательные корни; надземных арок нет.',
 size:[8.0,5.9,6.8],
}
const TAU=2*Math.PI
const {cos,sin,abs,max,min,floor,sqrt}=Math
function rng(seed){
 let x=(seed|0)||1
 return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
}
const barkDry=[0x6a494d,0x886363,0x7d6265,0xa18a80,0x51414a,0xa78a76]
const barkWet=[0x44333b,0x5c3c45,0x644952,0x503745,0x755359,0x826864]
const barkScales=[0x715650,0x594747,0x977965,0xa48b7e,0x88666e]
const peat=[0x483841,0x5c4b50,0x66585a,0x7c6561,0x973b55,0x575258]
const foliage=[
 [0x114e4a,0x26725b,0x348b57,0x55a558,0x74ae4d],
 [0x18573d,0x286b4d,0x368453,0x56a04a,0x92b653],
 [0x245d44,0x337350,0x508651,0x799f4b,0xa8bc55],
]
const silver=[[0x658785,0x8eaaa0,0xb2c5ad],[0x5c857f,0x87a397,0xb7cbb2],[0x6a8072,0x9cac92,0xc0c7a6]]

export function create(T,{lod=0,seed=1}={}){
 lod=max(0,min(2,lod|0))
 const rand=rng(seed^0x26c4f05),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),P=a=>V(...a)
 const choose=a=>a[floor(rand()*a.length)],m=(a,b,t)=>a+(b-a)*t
 const tree=new T.Group();tree.name=spec.id+' · LOD '+lod
 tree.userData={species:spec.species,lod,seed,base:'mudline',style:'Avicennia: columnar pneumatophores'}
 const wood=meshBin('Ломаный ствол и ветви',.91)
 const roots=lod===2?wood:meshBin('Дыхательные корни',.95)
 const green=meshBin('Крона · кожистая лицевая сторона',.77)
 const pale=lod===0?meshBin('Лист · серебристая изнанка',.88):green
 const detail=lod===0?meshBin('Кора, жилки и плоды',.92):wood
 const cache=new Map()
 function color(n){
   if(!cache.has(n))cache.set(n,new T.Color(n))
   return cache.get(n)
 }
 function meshBin(name,rough){
   const points=[],colors=[]
   return {
     tri(a,b,c,ink){
       const tinted=Array.isArray(ink)?ink:[ink,ink,ink]
       let j=0
       for(const p of [a,b,c]){
         points.push(p.x,p.y,p.z)
         const t=typeof tinted[j]==='number'?color(tinted[j++]):tinted[j++]
         colors.push(t.r,t.g,t.b)
       }
     },
     build(){
       if(!points.length)return
       const geo=new T.BufferGeometry()
       geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
       geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
       geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere()
       const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:rough,flatShading:false,side:T.DoubleSide}))
       mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;tree.add(mesh)
     }
   }
 }
 // Parallel transport keeps a fork's bark ribs facing continuous directions.
 function tube(bin,points,steps,sides,rb,rt,inks,wavy=.12,baseFlare=0){
   const curve=new T.CatmullRomCurve3(points)
   const rings=[],tint=[],seedAngle=rand()*TAU
   const frame=new T.Quaternion(),old=V(),u=V(),v=V()
   const barkAngular=Array.from({length:sides},()=>rand())
   for(let j=0;j<=steps;j++){
     const f=j/steps,p=curve.getPoint(f),g=curve.getTangent(f).normalize()
     if(j===0)u.crossVectors(g,abs(g.y)>.93?V(0,0,1):V(0,1,0)).normalize()
     else u.applyQuaternion(frame.setFromUnitVectors(old,g)).normalize()
     old.copy(g);v.crossVectors(g,u).normalize()
     const r=m(rb,rt,f**.83)*(1+baseFlare*(1-f)**6)
     const ring=[],shade=[]
     for(let i=0;i<sides;i++){
       const a=seedAngle+TAU*i/sides
       const b=r*(1+wavy*(1.9*barkAngular[i]-1+.43*sin(5*f+a)))
       ring.push(p.clone().addScaledVector(u,b*cos(a)).addScaledVector(v,b*sin(a)))
       shade.push(j<=1&&baseFlare?barkWet[i%barkWet.length]:inks[(i+floor(3*barkAngular[i])+Number(j%4===0))%inks.length])
     }
     rings.push(ring);tint.push(shade)
   }
   for(let j=0;j<steps;j++)for(let i=0;i<sides;i++){
     const a=rings[j][i],b=rings[j][(i+1)%sides],c=rings[j+1][i],d=rings[j+1][(i+1)%sides]
     const q=tint[j][i],s=tint[j+1][i]
     bin.tri(a,b,c,[q,q,s]);bin.tri(c,b,d,[s,q,s])
   }
   return {curve,rings}
 }

 // Several trunks peel at the same crowded foot, but none forms a stilt.
 const stems=[
  [[-.09,-.045,.06],[-.37,.91,-.06],[-.57,2.25,.04],[-.66,3.54,.29],[-.87,4.52,.62]],
  [[.16,-.04,.02],[.43,.93,.12],[.71,2.02,.16],[1.11,2.81,.18],[1.6,3.73,.40]],
  [[.03,.22,-.13],[.20,1.19,-.30],[.34,2.21,-.51],[.38,3.02,-.88],[.40,4.15,-1.23]]
 ].map(c=>c.map(P))
 const jitter=(p,s=.09)=>{
   p.x+=(rand()-.5)*s;p.z+=(rand()-.5)*s
   return p
 }
 for(let i=0;i<stems.length;i++){
   const {rings}=tube(wood,stems[i].map(p=>jitter(p)),[7,4,3][lod],[9,6,4][lod],[.34,.265,.205][i],
     [.069,.052,.044][i],barkDry,.22,i===0?.34:.24)
   if(lod===0)for(let e=0;e<18;e++){
     const j=1+floor(rand()*(rings.length-2)),i=floor(rand()*9),k=(i+1)%9
     const r=rings[j],up=rings[j+1],a=r[i],b=r[k],c=up[i],d=up[k]
     const mixP=(x,y)=>a.clone().lerp(b,x).lerp(c.clone().lerp(d,x),y)
     const center=r.reduce((s,p)=>s.add(p),V()).divideScalar(r.length)
     const at=(x,y)=>{
       const p=mixP(x,y);const n=p.clone().sub(center);n.y=0
       return p.addScaledVector(n.normalize(),.005+.004*rand())
     }
     const x=.14+rand()*.32,y=.11+rand()*.30,s=.13+rand()*.23,l=.19+rand()*.27
     const A=at(x,y),B=at(x+s,y+.044),C=at(x+s*.16,y+l),D=at(x+s*.93,y+l*.87),patch=choose(barkScales)
     detail.tri(A,B,C,patch);detail.tri(C,B,D,patch)
   }
 }
 // The short buttress fingers run *down into* the mud, not up in a ring.
 for(let i=0,n=lod===2?3:6;i<n;i++){
   const a=i*TAU/n+rand()*.47,x=cos(a),z=sin(a)
   const r=.48+rand()*.65,k=.36+rand()*.18
   tube(wood,[V(x*.17,.32,z*.17),V(x*k,.16,z*k),V(x*r,-.025,z*r)],
     lod===0?3:2,lod===0?5:3,.138,.016,barkWet,.19)
 }
 // Avicennia pencils: irregular patches, one side caught by a high-water
 // stain. Their taper is palpable in the orbit, not rows of flat spikes.
 for(let i=0,n=[31,19,10][lod];i<n;i++){
   const a=i*2.39996323+.35*(rand()-.5),r=.56+1.66*sqrt((i+.5)/n),v=rand()
   const spread=.87+.23*sin(a*2.17)
   const x=r*cos(a)*spread-.08,z=r*sin(a)/spread+.17
   const h=.103+.34*v*v+.11*Number(i%7===0),w=.028+.033*rand()
   const knee=(rand()-.5)*.11
   const bend=V(knee,.0,(rand()-.5)*.10)
   const p=V(x,-.034,z)
   const b=p.clone().add(V(bend.x*.3,h*.61,bend.z*.3))
   const c=p.clone().add(V(bend.x,h,bend.z))
   tube(roots,[p,b,c],[2,2,1][lod],[4,3,3][lod],w,.0025,peat,.22,.21)
 }
 // Lace the heavy crown into a wide sloping shoulder, rather than a sphere.
 const bunches=[
   [-2.40,3.95,.84,0,1.00],[-2.50,4.22,-.62,0,.92],[-1.60,4.78,-1.49,0,1.12],
   [-1.25,4.94,.04,0,1.09],[-.78,4.86,1.34,0,1.00],[-.03,4.30,1.88,1,.95],
   [1.12,4.38,1.40,1,1.07],[2.52,3.82,.81,1,1.12],[2.31,4.17,-.38,1,1.15],
   [1.56,4.78,-1.52,2,1.04],[.40,4.90,-2.14,2,1.12],[-.69,4.30,-2.37,2,.92],
 ]
 // The inward sprays close the gap between the three trunks and fade
 // into one shaded mass; this is a crown, not a row of individual umbrellas.
 bunches.push(...(lod===2?[[-.10,4.59,-.34,0,1.66]]:[
   [-.40,4.64,.18,0,1.06],[.24,4.64,-.83,2,1.08],[.25,4.16,.83,1,1.02],
 ]))
 const crown=bunches.map(([x,y,z,stem,scale])=>({
   pos:V(jitter(V(x,0,z),.23).x,y+.12*(rand()-.5),z+.21*(rand()-.5)),stem,scale,
 }))
 function structure(c,i,rot){
   const end=c.pos.clone().add(V(-.06,-.16,.045)),origin=stems[c.stem][i%3===0?2:3]
   const b=origin.clone().lerp(end,.41),d=origin.clone().lerp(end,.74)
   b.y-=.14;d.y+=.045+.08*sin(rot)
   b.x+=.10*cos(rot);b.z+=.12*sin(rot)
   tube(wood,[origin,b,d,end],[4,3,2][lod],[6,4,3][lod],.067+scale(c)*.031,.016,barkDry,.19)
 }
 const scale=c=>c.scale
 function clump(c,i,rot){
   const origin=c.pos.clone().add(V(0,-.116,0))
   const n=[7,6,4][lod],len=c.scale
   const tip=origin.clone().add(V(-.15,(lod===0?.19:.36)*len,.13))
   const root=origin.clone().add(V(.06,-(lod===0?.22:.29)*len,-.04))
   const ring=[]
   for(let j=0;j<n;j++){
     const a=rot+j*TAU/n,r=len*([.45,.57,.77][lod]+.22*rand())
     ring.push(origin.clone().add(V(r*cos(a)*1.17,(rand()-.56)*len*.20,r*sin(a)*.94)))
   }
   for(let j=0;j<n;j++){
     const k=(j+1)%n,palette=foliage[i%foliage.length]
     green.tri(tip,ring[k],ring[j],[palette[3],palette[(j%2)+1],palette[(j%2)+2]])
     green.tri(root,ring[j],ring[k],[palette[0],palette[1],palette[(j%2)+1]])
   }
 }
 function leaf(base,angle,rise,length,width,greenTone,lowerTone,addRib,addSilver){
   const side=V(-sin(angle),0,cos(angle)),along=V(cos(angle),rise,sin(angle)).normalize()
   const back=base.clone().addScaledVector(along,length)
   back.y-=length*.11
   const M=base.clone().addScaledVector(along,length*.51);M.y+=length*.079
   const L=base.clone().addScaledVector(along,length*.45).addScaledVector(side,width)
   const R=base.clone().addScaledVector(along,length*.54).addScaledVector(side,-width*.88)
   L.y-=width*.21; R.y-=width*.28
   const fill=greenTone[2],edge=greenTone[3],shaft=greenTone[1]
   green.tri(base,M,L,[shaft,edge,fill]);green.tri(base,R,M,[shaft,fill,edge])
   if(lod===0){
     const u=base.clone().addScaledVector(along,length*.74)
     const b=u.clone().addScaledVector(side,width*.58),c=u.clone().addScaledVector(side,-width*.56)
     b.y-=width*.17;c.y-=width*.21
     green.tri(L,M,b,[fill,edge,fill]);green.tri(b,M,back,[fill,edge,greenTone[4]])
     green.tri(M,R,c,[edge,shaft,fill]);green.tri(M,c,back,[edge,fill,greenTone[4]])
   }else{
     green.tri(L,M,back,[fill,edge,greenTone[4]])
     green.tri(M,R,back,[edge,shaft,greenTone[4]])
   }
   if(lod===0&&addSilver){
     const under=p=>p.clone().add(V(0,-.004,0))
     const a=under(base),b=under(M),c=under(L),d=under(R),e=under(back)
     pale.tri(a,c,b,[lowerTone[0],lowerTone[2],lowerTone[1]])
     pale.tri(c,e,b,[lowerTone[1],lowerTone[2],lowerTone[1]])
     pale.tri(a,b,d,[lowerTone[0],lowerTone[1],lowerTone[2]])
     pale.tri(b,e,d,[lowerTone[1],lowerTone[2],lowerTone[0]])
     if(addRib){
       const E=M.clone().add(V(0,.003,0)),f=E.clone().addScaledVector(side,.014),g=E.clone().addScaledVector(side,-.009)
       const h=base.clone().lerp(M,.19).add(V(0,.005,0)),i=back.clone().lerp(M,.34).add(V(0,.004,0))
       detail.tri(h,g,f,greenTone[4]);detail.tri(f,g,i,greenTone[3])
     }
   }
 }
 function fruit(base,ang,s){
   const k=V(cos(ang),0,sin(ang)),l=V(-sin(ang),0,cos(ang))
   const top=base.clone().add(V(0,.027,0)),bottom=base.clone().add(V(.018,-.19*s,.021))
   const mid=base.clone().lerp(bottom,.50),r=s*.074,a=mid.clone().addScaledVector(k,r),b=mid.clone().addScaledVector(l,r*.96)
   const c=mid.clone().addScaledVector(k,-r*.87),d=mid.clone().addScaledVector(l,-r*.83)
   for(const [x,y,t] of [[a,b,0x9bba5a],[b,c,0xc0c96e],[c,d,0x8f9e53],[d,a,0x72874d]]){
     detail.tri(top,y,x,[0xccd497,t,t]);detail.tri(x,y,bottom,[t,t,0x697e48])
   }
 }
 for(const [i,c] of crown.entries()){
   const spin=i*2.4+rand()*.83
   if(i<12&&(lod!==2||i%3===0))structure(c,i,spin)
   clump(c,i,spin)
   if(lod===2)continue
   const n=lod===0?(i<12?15:10):6
   if(lod===0&&i<12)for(let j=0;j<2;j++){
     const a=spin+j*2.1,P=c.pos.clone().add(V(.70*cos(a),.16+j*.05,.70*sin(a)))
     const Q=c.pos.clone().lerp(P,.64).add(V(0,.082,0))
     tube(wood,[c.pos,Q,P],2,4,.028,.004,[0x48524a,0x657255,0x877557],.12)
   }
   for(let j=0;j<n;j++){
     const a=spin+j*2.39996,r=.145+c.scale*.53*sqrt((j+.48)/n)
     const v=c.pos.clone().add(V(r*cos(a)*1.08,(rand()-.45)*.38+.10*sin(a),r*sin(a)))
     const wind=a+.62*sin(i*.88-j*.68)*(j%2?-1:1)
     const l=(lod===0?.44:.51)+.43*rand(),w=l*(.27+.11*rand())
     // Every blade grows from a real petiole that overlaps the inner shoot;
     // a sharp top silhouette must not turn into loose cards in the orbit.
     const foot=c.pos.clone().lerp(v,.35);foot.y-=.047
     const rib=V(-sin(a)*.019,.005,cos(a)*.019)
     wood.tri(foot.clone().add(rib),foot.clone().sub(rib),v,[0x58684e,0x59644b,0x91a35b])
     const upper=foliage[(i+Number(j%5===0))%foliage.length],lower=silver[i%silver.length]
     leaf(v,wind,-.37+.85*rand(),l,w,upper,lower,j%3===0,j%2===0)
     if(lod===0&&j===12&&i%2===0)fruit(v.clone().add(V(.05,-.10,.01)),wind,.75+.27*rand())
   }
 }
 for(const bin of new Set([wood,roots,green,pale,detail]))bin.build()
 const count=tree.children.reduce((sum,c)=>sum+c.geometry.attributes.position.count/3,0)
 tree.userData.triangles=count
 return tree
}
