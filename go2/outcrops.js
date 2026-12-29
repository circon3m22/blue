// Exposed beds keyed to the survey, independent of the order tiles are visited.
const Outcrops=(()=>{
  const {abs,sin,cos,min,max,hypot,floor,PI}=Math
  function sequence(seed){
    let s=seed|0
    return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296
  }
  const rocks={
    sandstone:[0x884735,0xb86b48,0xce8551,0xe3aa70,0xf6c783],
    shale:[0x494052,0x6a6066,0x857475,0xa38b7e,0xc0ad98],
    granite:[0x3c394e,0x595666,0x706f84,0x918b97,0xb8acaa],
    limestone:[0x4c4947,0x6b6660,0x90867b,0xb3a38c,0xd3c7a6]
  }
  const cell=18
  function locate({height,bounds,safe,biome}){
    const sites=[]
    const [x0,z0,x1,z1]=bounds
    for(let i=floor(x0/cell);i<=x1/cell;i++)for(let j=floor(z0/cell);j<=z1/cell;j++){
      const seed=Math.imul(i,73428767)^Math.imul(j,912931)^0x58ab06
      const rand=sequence(seed)
      let best
      for(let attempt=0;attempt<4;attempt++){
        const x=(i+.22+rand()*.56)*cell,z=(j+.22+rand()*.56)*cell
        if(x<x0||z<z0||x>x1||z>z1)continue
        const y=height(x,z)
        if(y<.36)continue
        const dx=height(x-2,z)-height(x+2,z),dz=height(x,z-2)-height(x,z+2)
        const grade=hypot(dx,dz)*.25
        if(grade>2.65||grade<.085||best&&best.grade>=grade)continue
        const kind=biome(x,y,z)
        if(grade<.52&&kind!=='sandstone'&&rand()>.062)continue
        if(grade<.29&&kind==='sandstone'&&rand()>.29)continue
        if(!safe(x,z,2.7))continue
        best={seed,x,y,z,kind,grade,angle:Math.atan2(dz,dx)}
      }
      if(!best)continue
      const {x,y,z,angle,grade,kind}=best
      // The local positive z axis faces downhill, x follows the contour.
      const U=sin(angle),V=-cos(angle)
      const point=(u,v)=>[x+U*u-V*v,z+V*u+U*v]
      const bed=(u,v)=>height(...point(u,v))
      const clear=(u,v,pad)=>safe(...point(u,v),pad)
      let arch=grade<.84&&grade>.16&&rand()<.13&&abs(bed(-3,0)-bed(3,0))<1.6
      if(arch)for(const u of [-4,-2,0,2,4])if(!clear(u,0,2.3)||bed(u,0)<.24)arch=false
      const size=arch?1:min(1.34,.62+grade*.37)*(.78+rand()*.32)
      if(!arch&&(!clear(-1.85*size,0,1.9)||!clear(1.85*size,0,1.9)))continue
      const snow=y>82,roots=!snow&&!arch&&kind!=='sandstone'&&rand()<.54
      const site={...best,arch,point,bed,size,snow,roots,colliders:[]}
      function solid(u,v,a,b,cap){
        const [cx,cz]=point(u,v)
        site.colliders.push({x:cx,z:cz,a,b,cap,U,V})
      }
      if(arch){
        site.spring=max(y,bed(-2.8,0),bed(2.8,0),bed(-1,0),bed(1,0))+2.25
        solid(-2.94,0,1.47,1.35,site.spring+1)
        solid( 2.94,0,1.47,1.35,site.spring+1)
      }else{
        site.cap=max(y+.98*size,bed(0,-1.25*size)+.4*size)
        solid(0,0,2.6*size,1.5*size,site.cap)
      }
      sites.push(site)
    }
    return sites
  }
  function build(s,art,detail=true){
    const {tri,rod}=art,{point,bed,kind,seed,snow,size,arch}=s
    const rand=sequence(seed^0x478cc98),palette=rocks[kind]
    function at(u,y,v){const [x,z]=point(u,v);return [x,y,z]}
    function face(col,a,b,c,d){tri(col,a,b,c);tri(col,c,d,a)}
    // Irregular horizontal rings. A narrow, softer bed weathers away
    // under the next slab, leaving a dark joint and a genuine underside.
    function block(u,v,lo,hi,w,d,n,cap,lean=0,broken=false){
      const tilt=(rand()-.5)*.39,twist=rand()*.54
      const plan=[]
      for(let k=0;k<n;k++){
        const a=twist+2*PI*(k+rand()*.27)/n
        const r=.72+rand()*.39
        const p=t=>Math.sign(t)*abs(t)**.87*r
        plan.push([p(cos(a)),p(sin(a)),rand()-.5])
      }
      const profile=broken?[[0,.82,1],[.68,1,2],[1,.67,3]]:
        [[0,.81,0],[.16,1,1],[.52,.98,2],[.76,1.01,2],[.93,.96,3],[1,.79,3]]
      // Consume the same seeded sequence in both meshes. Distant
      // blocks bridge the fine bevels between identical contour rings.
      let last
      for(const [h,b,tone] of profile){
        if(!detail&&!broken&&(h===.16||h===.52||h===.93)){
          for(let k=0;k<n;k++)rand()
          continue
        }
        const ring=plan.map(([x,z,r],k)=>{
          const taper=broken?b:b+.11*sin(k*13+h*8+u)+.14*r
          const ledge=tilt*x*min(.6,w)+r*.24*min(1,w)
          const px=u+x*w*taper,pz=v+z*d*taper+lean*h
          return at(px,lo+(hi-lo)*h+ledge+min(1,w)*(.113*px-.17*pz+.08*sin(px*2+pz)),pz)
        })
        if(!last){
          const base=at(u,lo-.12*min(1,w),v)
          for(let k=0;k<n;k++)tri(palette[0],base,ring[k],ring[(k+1)%n])
        }
        if(last)for(let k=0;k<n;k++){
          const j=(k+1)%n
          const color=palette[max(0,tone-(rand()<.17?1:0))]
          face(color,last[k],ring[k],ring[j],last[j])
        }
        last=ring
      }
      const top=at(u,hi+(.12+.113*u-.17*v)*min(1,w),v+lean)
      for(let k=0;k<n;k++)tri(cap,top,last[(k+1)%n],last[k])
    }
    const crown=snow?0xe1e4ed:s.roots?0x84834b:palette[4]
    function stack(u,v,width,top,bottom,count){
      const offset=rand()*6.28
      let lower=bottom
      for(let k=0;k<count;k++){
        const b=(k+1)/count
        const upper=k===count-1?top:bottom+(top-bottom)*(b+(rand()-.5)*.57/count)
        const retreat=arch?0:(1-b)*size*.88
        const shelf=width*(1.22-.39*b+rand()*.17)
        const x=u+width*.16*sin(offset+3*b),z=v+retreat+width*.15*cos(offset+5*b)
        block(x,z,lower-.31,upper,shelf,shelf*(arch?.94:.66),
          12,k===count-1?crown:palette[2],.06+.21*rand())
        lower=upper
      }
      // Split, leaning sections break the terrace into unequal buttresses.
      for(let j=0;j<5;j++){
        const side=j%2?1:-1
        const reach=width*(.23+rand()*.3)
        const x=u+side*(.43+.64*rand())*width
        const z=v+width*(.18+.53*rand())
        const base=bed(x,z)
        const cap=min(top+.1,bottom+(top-bottom)*(.31+.69*rand()))
        if(cap>base+.18)block(x,z,base-.5,cap,reach,reach*.89,7,palette[3],-.22*rand())
      }
    }
    if(arch){
      // A sweep along the vault connects the buttresses. The intrados
      // and the two broken lips are visible from either side of the opening.
      const spring=s.spring
      for(const sign of [-1,1]){
        const u=sign*2.96
        stack(u,0,1.7,spring+(sign<0?.59:.97),min(bed(u,0),bed(u,1.4),bed(u+sign,1))-.86,sign<0?3:2)
        const apron=u+sign*1.41
        block(apron,0,bed(apron,0)-.86,spring+(sign>0?.56:-.44),1.25,1.63,9,palette[3],.22)
      }
      for(let i=0;i<5;i++){
        const u=(i-2)*1.12
        block(u,.05,spring+1.23-.2*abs(u),spring+3.46-.31*abs(u)+.34*sin(u*2.7),1.02+rand()*.36,.9+rand()*.32,8,crown,.1)
      }
      let last
      const ring=[[0,-.8],[.16,-1.14],[.77,-1.09],[1,-.77],[1,.68],[.82,1.1],[.16,1.05],[0,.79]]
      for(let i=0;i<=16;i++){
        const a=PI*i/16,run=sin(a)
        const inner=1.64+.29*sin(4*a)+.17*rand(),width=1.47+.84*abs(cos(a))+.63*rand()
        const row=ring.map(([r,v])=>at(cos(a)*(inner+width*r),spring-.18+run*(inner*.96+width*r*.76)+.19*sin(4*a)+.08*rand(),v*(.83+.29*rand())+.21*sin(2*a)))
        if(last)for(let k=0;k<8;k++){
          const next=(k+1)%8
          face(k===3?crown:palette[[1,2,3,4,3,2,1,0][k]],last[k],row[k],row[next],last[next])
        }
        last=row
      }
    }else{
      const low=min(bed(0,1.85*size),bed(-1.6*size,1.3*size),bed(1.6*size,1.3*size),s.y)-.54
      stack(0,-.35*size,2.76*size,s.cap,low,min(6,max(2,Math.round((s.cap-low)/.87))))
      // Secondary ledges interrupt the main bedding plane on one flank.
      const sign=rand()>.5?1:-1
      const u=sign*1.78*size,v=.94*size
      const y=bed(u,v)
      stack(u,v,size*1.04,min(s.cap-.18,y+.8*size),min(y-.54,bed(u,v+size)-.3),2)
      if(detail&&s.roots){
        // Tapered runners emerge from the lip, fork, and dive back into
        // the debris, tracking the actual bed rather than a vertical plane.
        for(let i=0;i<4;i++){
          const a=(rand()-.5)*1.6*size
          let prev=at(a,s.cap-.18,.3*size)
          for(let j=1;j<=9;j++){
            const t=j/9,x=a+.27*sin(t*8+i)+.4*t*sign
            const z=size*(1.38*min(t*4,1)+.83*t+.13*sin(t*9+i))
            const p=at(x,s.cap*(1-t)+(bed(x,z)-.13)*t+.12*sin(t*PI),z)
            rod(j<3?0x664334:0x8a5a36,prev,p,(.102-.084*t)*size)
            if(j===4||j===6){
              const d=x+.34*(i%2?1:-1)
              const fork=at(d,p[1]-.25,z+.15)
              rod(0x56352a,p,fork,.042*size)
              rod(0x875738,fork,at(d+.13,bed(d,z+.5)-.08,z+.5),.022*size)
            }
            prev=p
          }
        }
      }
    }
    // Rockfall fans sort themselves by size, with a few larger blocks
    // caught just beneath the joint and finer fragments farther downhill.
    if(!detail)return
    const side=rand()<.5?1:-1
    for(let j=0;j<15;j++){
      const q=rand(),u=arch?(j%2?1:-1)*(2.2+rand()*1.8):size*(side*.84+(rand()-.5)*(3+q*2))
      const v=size*(1.35+q*2.24),y=bed(u,v),r=size*(.077+(.41-.3*q)*rand())
      if(y<-.35)continue
      block(u,v,y-r*.73,y+r*(.42+.52*rand()),r*1.38,r,5+Math.floor(rand()*3),palette[j%3+2],0,true)
    }
  }
  // Sample the rock at world scale. Beds continue around corners and
  // through separate blocks, with small veins cut into the same strata.
  function material(T,mineral,sky){
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    mat.onBeforeCompile=shader=>{
      shader.uniforms.strataMap={value:mineral}
      shader.uniforms.strataRain=sky.shared.weather
      shader.vertexShader='varying vec3 rockP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nrockP=position;')
      shader.fragmentShader='varying vec3 rockP; uniform sampler2D strataMap; uniform vec4 strataRain;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 nRock=normalize(cross(dFdx(rockP),dFdy(rockP))+vec3(.0000001));
          vec3 weight=nRock*nRock;
          float yBed=rockP.y-.117*rockP.x+.086*rockP.z;
          vec4 vein=texture2D(strataMap,vec2(rockP.z,yBed)*vec2(.132,.31))*weight.x
            +texture2D(strataMap,rockP.xz*.19)*weight.y
            +texture2D(strataMap,vec2(rockP.x,yBed)*vec2(.127,.29))*weight.z;
          vec2 chipUV=vec2(rockP.x+rockP.z*.71,yBed-.28*rockP.z);
          vec4 chip=texture2D(strataMap,chipUV*.64);
          float seam=abs(fract(yBed*1.86+.44*vein.r+.12*chip.r)-.5);
          float joint=1.-smoothstep(.013,.072+fwidth(yBed)*.34,seam);
          float fault=1.-smoothstep(.004,.041,abs(fract(chipUV.x*.79+vein.a*.56+.037*yBed)-.5));
          float cleft=(.31*joint+.36*fault)*(1.-smoothstep(.08,.38,fwidth(yBed)));
          float shade=clamp(.97+1.13*(vein.r-.5)+.57*(chip.r-.5)+.63*(vein.g-.5)-cleft,.41,1.32);
          diffuseColor.rgb*=shade*(1.-strataRain.y*.19);
        `)
    }
    return mat
  }
  function create(scene,model,config){
    const sites=locate(config),chunks=new Map(),contacts=new Map()
    for(const s of sites){
      const x=floor(s.x/54),z=floor(s.z/54),key=x+z*1024
      if(!chunks.has(key))chunks.set(key,{x:(x+.5)*54,z:(z+.5)*54,sites:[]})
      chunks.get(key).sites.push(s)
      contacts.set(floor(s.x/cell)+1024*floor(s.z/cell),s.colliders)
    }
    function contact(p){
      const key=floor(p.x/cell)+1024*floor(p.z/cell)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const group=contacts.get(key+i+j*1024)
        if(!group)continue
        for(const {x,z,a,b,cap,U,V} of group){
          if(p.y>cap+.06)continue
          const dx=p.x-x,dz=p.z-z
          if(abs(dx)>a+b+1||abs(dz)>a+b+1)continue
          const u=dx*U+dz*V,v=dz*U-dx*V
          const r=hypot(u/(a+.23),v/(b+.23))
          if(r>=1)continue
          const du=r?u/r-u:0,dv=r?v/r-v:b+.23
          p.x+=du*U-dv*V;p.z+=du*V+dv*U
        }
      }
    }
    function update(camera,hidden){
      for(const c of chunks.values()){
        const d=hypot(camera.x-c.x,camera.z-c.z)
        const show=!hidden&&camera.y<520&&d<202
        // Hysteresis keeps a camera near the threshold from rebuilding
        // the same cell every frame. No change to collisions or terrain.
        const detail=d<(c.detail?105:84)
        if(c.mesh&&(d>256||show&&detail!==c.detail)){
          scene.remove(c.mesh)
          c.mesh.geometry.dispose()
          c.mesh=null
        }
        if(show&&!c.mesh){
          c.detail=detail
          c.mesh=model(art=>{for(const s of c.sites)build(s,art,detail)},'Скальный уступ · сланец и песчаник')
          if(config.material)c.mesh.material=config.material
          c.mesh.castShadow=detail
          c.mesh.receiveShadow=true
          scene.add(c.mesh)
        }
        if(c.mesh)c.mesh.visible=show
      }
    }
    return {sites,update,contact}
  }
  return {create,locate,build,material}
})()
if(typeof module!=='undefined')module.exports=Outcrops
