import * as T from 'three'
const {sin,cos,abs,min,max,PI,hypot}=Math
function randomStream(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
// Paint in island space. The brush marks stay anchored while the player moves.
export function paintIsland(height,path){
 const size=1536,rand=randomStream(496),c=document.createElement('canvas')
 c.width=c.height=size
 const g=c.getContext('2d')
 const field=['#459d77','#5ab579','#68c675','#83d16a','#9cd864']
 const fill=(color,x,z,w,h)=>{g.fillStyle=color;g.fillRect(Math.floor(x),Math.floor(z),w,h)}
 const lanes=(x,z)=>min(abs(x-path(z)),abs(z+5+.13*x)+max(0,x+1),hypot(x-5,z+14)*.63)
 for(let row=0;row<size;row+=2){
   const z=row*72/size-36
   for(let i=0;i<size;i+=2){
     const x=i*72/size-36
     const noise=sin(x*2+sin(z*3))+cos(z*2.7+x*.8)+.53*sin(x*5-z*4)+.52*sin(z*9+x*8)+rand()*.65
     const d=lanes(x,z)+noise*.092
     const sand=height(x,z)<-.45+noise*.05||z>11.2+1.1*cos(x*.5)+noise*.31||z>3&&abs(x)>14.2+noise*.32
     const color=sand?(noise>.9?'#fff0c1':noise<-.85?'#ffdfa7':'#ffe6b4'):d<1.04?(noise>1.3?'#ffd591':'#f9c48a'):d<1.17?'#e4ad6d':d<1.29?'#bbca60':field[max(0,min(4,Math.floor(2.4+noise*.92)))]
     fill(color,i,row,2,2)
   }
 }
 for(let i=0;i<35500;i++){
   const a=rand()*size,b=rand()*size,x=a*72/size-36,z=b*72/size-36
   if(lanes(x,z)<1.17||height(x,z)<-.45||z>11){
     fill(rand()<.55?'#ffe9b199':'#b95d493f',a,b,rand()<.4?3:1,1)
   }else{
     const bright=rand()<.49
     fill(bright?'#f0fc8280':'#006e6855',a,b,2,1)
     if(i%3===0)fill(bright?'#ffffa79c':'#136d5966',a+2,b-1,1,1)
   }
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4
 return tex
}

export function gardens({world,group,blob,box,rod,height,path,homes}){
 const rand=randomStream(92)
 const pick=a=>a[Math.floor(rand()*a.length)]
 // Split-leaf rosettes with alternating facets and sprays of blossoms.
 const leaves=[],colors=[]
 function tri(a,b,c,tint){
   leaves.push(...a,...b,...c)
   const ink=new T.Color(tint)
   for(let k=0;k<3;k++)colors.push(ink.r,ink.g,ink.b)
 }
 function rosette(x,z,s){
   const y=height(x,z)-.06
   for(let k=0;k<10;k++){
     const a=k*2.4+x,b=s*(.47+rand()*.54),h=s*(.36+rand()*.54)
     const tip=[x+b*cos(a),y+h*(k%2?.54:1),z+b*sin(a)]
     const mid=[x+.55*b*cos(a),y+h*.78,z+.55*b*sin(a)]
     const base=[x,y,z]
     for(const side of [-1,1]){
       const v=[mid[0]-side*b*.18*sin(a),mid[1]-.05,mid[2]+side*b*.18*cos(a)]
       const tint=side>0?pick([0x187769,0x218663,0x3eaf67]):pick([0x73c956,0x9edd58,0x53c886])
       tri(base,mid,v,tint);tri(mid,tip,v,tint)
     }
   }
 }
 for(let i=0;i<530;i++){
   const x=rand()*29-14.5,z=rand()*29-18.5
   if(homes.near(x,z,.31)||z>11||height(x,z)<-.68||abs(x-path(z))<1.38||abs(z+5+.13*x)<1.28&&x<1)continue
   const s=.24+rand()**2*.69
   rosette(x,z,s)
   if(i%3)continue
   const c=pick([0xff4250,0xff658b,0xff9b14,0xffefe0])
   for(let k=0;k<4;k++){
     const u=x+rand()*.55-.28,v=z+rand()*.55-.28,h=height(u,v)+s*.53+.07+rand()*.13
     box(world,0x147e56,u,h-.22,v,.024,.48,.024)
     for(let j=0;j<5;j++){
       const a=j*1.257
       blob(world,c,u+.073*cos(a),h+.037*sin(a),v+.073*sin(a),.068,.048,.067)
     }
     blob(world,0xffdc37,u,h+.041,v,.058,.058,.059)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 const plant=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 plant.receiveShadow=true;world.add(plant)
}

// Wind carries petals from the same direction across the whole bay.
export function breeze(scene){
 const rand=randomStream(184),n=158,mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide}),n)
 const obj=new T.Object3D(),seeds=Array.from({length:n},()=>[rand()*34,rand()*8,rand()*34])
 for(let i=0;i<n;i++)mesh.setColorAt(i,new T.Color([0xff937d,0xffedb5,0xffda73,0xffb5c3][i%4]))
 scene.add(mesh);mesh.frustumCulled=false
 return t=>{
   for(let i=0;i<n;i++){
     const [a,b,c]=seeds[i],phase=t*2+c
     obj.position.set((a+t*1.27)%34-17,5-(b+t*.46)%6+.3*sin(phase),c-21+sin(t*.72+a))
     obj.rotation.set(phase,b+sin(t),phase*.58)
     obj.scale.set(.108,.058,1);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)
   }
   mesh.instanceMatrix.needsUpdate=true
 }
}
