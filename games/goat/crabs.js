import * as T from 'three'
const {cos,sin,PI,min,max,hypot}=Math
export function crab({scene,group,rod,blob,ball,box},purple){
 const root=group(scene),body=group(root,0,.24),legs=[],pincers=[]
 const [shell,dark,tip]=purple?[0x9969dc,0x542a8e,0xffd551]:[0xff4933,0xba2336,0xffac5b]
 const V=T.Vector3
 blob(body,dark,0,0,0,.39,.215,.32)
 blob(body,shell,0,.06,0,.38,.20,.327)
 blob(body,0xffba70,0,-.091,.055,.32,.101,.26)
 box(body,0x391627,0,.018,.325,.143,.026,.027)
 for(const s of [-1,1]){
   ball(body,0xfff4db,s*.156,.21,.206,.098,.118,.089)
   ball(body,0x251f37,s*.156,.209,.269,.069,.083,.045)
   ball(body,0xffffff,s*.156-.014,.239,.31,.019,.02,.012)
   for(let i=0;i<3;i++){
     const g=group(body,s*.23,0,(i-1)*.142)
     const knee=new V(.241*s,.003,(i-1)*.1)
     rod(g,shell,new V(),knee,.054)
     rod(g,dark,knee,new V(s*.34,-.235,(i-1)*.137),.043)
     legs.push(g)
   }
   const g=group(body,s*.286,-.025,.148)
   rod(g,dark,new V(),new V(s*.19,.13,.22),.06)
   blob(g,shell,s*.19,.13,.22,.163,.15,.116)
   const claw=group(g,s*.19,.18,.22)
   for(const k of [-1,1])blob(claw,k>0?tip:shell,.084*k,.09,0,.061,.135,.089).rotation.z=-k*.22
   pincers.push(g)
 }
 if(purple)blob(body,tip,0,.281,0,.102,.056,.11)
 function pose(t,threat,snap){
   body.position.y=.24+.026*sin(t*2)+threat*.074
   for(let i=0;i<6;i++)legs[i].rotation.z=.34*sin(t+i*PI)
   for(const p of pincers)p.rotation.x=-.19+.15*cos(t*.45)-threat*.69+snap*.98
 }
 return {root,pose,crab:true,purple}
}
export function scuttle(a,dt,player,active,time,height,obstacles,hurt,play){
 const {p,x,z,purple}=a,d=hypot(player.x-p.x,player.z-p.z)
 const chasing=active&&d<5.4&&hypot(x-player.x,z-player.z)<7.8
 let speed=0,dx=0,dz=0,warn=0,snap=0
 if(a.state==='warn'){
   warn=min(1,(.58-a.timer)*5)
   if(a.timer<=0){a.state='rush';a.timer=.23;a.struck=false;play('choppy',p,.45,1.58)}
 }else if(a.state==='rush'){
   snap=1;speed=6.75;dx=sin(a.root.rotation.y);dz=cos(a.root.rotation.y)
   if(!a.struck&&d<1.01&&Math.abs(player.y-p.y)<.64){hurt();a.struck=true}
   if(a.timer<=0){a.state='rest';a.timer=1.21}
 }else if(a.timer<=0){
   const u=chasing?player.x:x+2.2*sin(time*.78+x),v=chasing?player.z:z+.64*sin(time+z)
   const angle=Math.atan2(u-p.x,v-p.z)
   a.root.rotation.y=angle+(chasing?0:PI*.5)
   if(chasing&&d<2.14){a.state='warn';a.timer=.58}
   else{
     const side=chasing?.45*sin(time*4+x):0
     dx=sin(angle+side);dz=cos(angle+side);speed=min(hypot(u-p.x,v-p.z)*4,chasing?(purple?2.45:1.9):1.23)
   }
 }
 const nx=p.x+speed*dt*dx,nz=p.z+speed*dt*dz
 if(height(nx,nz)>-1.42&&!obstacles.some(([u,v,r])=>hypot(nx-u,nz-v)<r+.29))p.set(nx,height(nx,nz),nz)
 a.phase+=dt*(2+speed*7);a.pose(a.phase,warn,snap)
}
