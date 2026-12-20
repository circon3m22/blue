import * as T from 'three'
const {cos,sin,PI}=Math
export function beach({world,group,box,tube,rod,blob,ball,palm,height,obstacles,reefs,rnd}){
 const props=[],parts=new Map()
 function add(g,paint,pole){
   const {x,z}=g.position,layer=-(props.length+1)
   const collider=[x,z,pole?.16:.61,pole?2.86:1.07]
   const meshes=[]
   const obj={base:g.position.clone(),pole,paint,collider,meshes,life:pole?3:2}
   g.userData.layer=layer;parts.set(layer,meshes)
   props.push(obj);obstacles.push(collider)
 }
 function breakProp(o){
   for(const mesh of o.meshes)mesh.visible=false
   const i=obstacles.indexOf(o.collider)
   if(i>=0)obstacles.splice(i,1)
 }
 function reset(){
   for(const o of props){
     if(!o.life)obstacles.push(o.collider)
     for(const m of o.meshes)m.visible=true
     o.life=o.pole?3:2
   }
 }
 const pale=0xfff3cf,oak=0xab6350,teal=0x009b9c,red=0xff483f
 function chair(x,z,angle,paint){
   const g=group(world,x,height(x,z),z)
   add(g,paint,false)
   g.rotation.y=angle
   for(const s of [-1,1]){
     for(const v of [-1,1])rod(g,oak,new T.Vector3(s*.47,-.15,v*.68),new T.Vector3(s*.47,.42,-v*.72),.048)
     rod(g,oak,new T.Vector3(s*.47,.4,-.37),new T.Vector3(s*.47,1.14,-1.03),.05)
   }
   for(let i=-3;i<=3;i++){
     const c=i%2?paint:pale
     box(g,c,i*.132,.396,.21,.133,.076,1.23)
     box(g,c,i*.132,.753,-.705,.133,.08,.99).rotation.x=.84
   }
   box(g,pale,0,1.068,-.887,.71,.136,.29).rotation.x=.84
 }
 function parasol(x,z,color){
   const pole=group(world,x,height(x,z),z)
   add(pole,color,true)
   tube(pole,oak,0,1.31,0,.043,.053,2.8)
   const top=group(pole,0,2.65,0);top.rotation.z=.14
   ball(top,0xffbd36,0,.04,0,.092,.11,.092)
   for(let i=0;i<12;i++){
     const p=(j,r,y)=>[cos(j*PI/6)*r,y,sin(j*PI/6)*r]
     const a=p(i,.84,-.19),b=p(i+1,.84,-.19),c=p(i,1.55,-.56),d=p(i+1,1.55,-.56)
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,...b,...a,...a,...b,...c,...b,...d,...c,...c,...d,...p(i+.5,1.55,-.74)],3))
     geo.computeVertexNormals()
     // Use the island material so each canopy can be hidden independently.
     const panel=box(top,i%2?color:pale,0,0,0,1,1,1);panel.geometry=geo
     rod(top,pale,new T.Vector3(...a),new T.Vector3(...c),.017)
   }
 }
 for(const [x,z,c] of [[-6,16,red],[7.3,15.2,teal],[13,11.8,red],[-13.2,12.1,teal]]){
   parasol(x,z,c)
   chair(x-1.11,z+.94,.24,c);chair(x+1.11,z+1.3,-.25,c)
 }
 for(const [x,z] of [[-12,9],[-8,11],[-3.4,12.5],[5,11.1],[9.2,12],[13,8],[-15,14.4],[15.2,15.3],[-10,17],[10.5,17.1]])palm(x,z,4.4+1.48*rnd())
 for(let i=0;i<365;i++){
   const x=rnd()*39-19,z=12+rnd()*16,y=height(x,z)
   if(y< -1.7)continue
   if(i%11===0){
     const g=group(world,x,y+.026,z)
     for(let k=0;k<5;k++){
       const a=k*2*PI/5+x
       blob(g,0xff733e,.079*sin(a),0,.079*cos(a),.045,.036,.105).rotation.y=a
     }
   }else if(i%6===0){
     const g=group(world,x,y+.013,z);g.rotation.y=i
     for(let k=-2;k<=2;k++)blob(g,k%2?0xffaf8a:pale,k*.032,0,0,.026,.043,.096).rotation.y=k*.22
   }else blob(world,i%2?0xf9c17b:pale,x,y+.009,z,.039+rnd()*.058,.023,.047)
 }
 for(const [x,z] of [[-12,25],[14,26],[4,30],[-19,20],[20,18]]){
   for(let j=0;j<7;j++){
     const a=j*2.4,r=j*.43
     const m=blob(world,j%2?0x574757:0x836464,x+r*cos(a),-1.94,z+r*sin(a),1.36-j*.11,1.86-j*.21,1.25-j*.1)
     reefs.push(m)
     if(j<5)obstacles.push([m.position.x,m.position.z,m.scale.x*.88,m.scale.y+1])
   }
 }
 return {props,parts,breakProp,reset}
}
