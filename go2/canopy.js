// Pixel-painted cutout boughs. One shared sheet, opaque depth writes and a
// single instanced draw per existing pool, including trunks and cast shadows.
const Canopy=(()=>{
  const {sin,cos,PI}=Math
  const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  let sheet
  function texture(T){
    if(sheet)return sheet
    const canvas=document.createElement('canvas'),s=128
    canvas.width=canvas.height=4*s
    const c=canvas.getContext('2d'),rnd=rng(73158)
    const dot=(x,y,w,h,ink)=>{
      c.fillStyle=ink;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
    }
    function line(x,y,u,v,r,ink){
      const n=Math.max(Math.abs(x-u),Math.abs(y-v),1)
      for(let j=0;j<=n;j++)dot(x+(u-x)*j/n,y+(v-y)*j/n,r,r,ink)
    }
    const leaves=['#243f35','#345a38','#487040','#639345','#8bb34b','#b0cd69','#d2dd86']
    const needles=['#102d35','#193e41','#215a4b','#317356','#579859','#8ab969','#bed989']
    const snow=['#29455d','#435d7c','#6a8bb2','#8eb1cd','#b9d5ea','#e1eff8','#fff8e9']
    for(let id=0;id<16;id++){
      c.save();c.translate(id%4*s,Math.floor(id/4)*s)
      c.beginPath();c.rect(4,4,120,120);c.clip()
      if(id<3){
        const bark=id===1?['#736150','#aa997e','#c3b598','#d6ccac','#f3e7c7']:['#422a2c','#573731','#754839','#905940','#ab7450']
        dot(4,4,120,120,bark[2])
        for(let i=0;i<290;i++){
          const x=rnd()*122,y=rnd()*131-10,l=3+rnd()*24,t=rnd()*4-2
          const color=bark[rnd()<.48?1:3]
          line(x,y,x+t,y+l,1+rnd()*2,color)
          if(i%4===0)line(x+1,y,x+t+1,y+l*.54,1,bark[4])
          if(i%7===0)dot(x,y,id===1?4+rnd()*19:1.6,id===1?1.8:5+rnd()*10,bark[0])
        }
        if(id===2)for(let i=0;i<320;i++)dot(5+rnd()*118,90+rnd()*36,3,6,leaves[1+i%3])
      }else if(id<=6){
        const frost=id===5,fruit=id===6,colors=frost?snow:leaves
        const knots=[]
        for(let j=0;j<93;j++){
          const a=j*2.4,r=Math.sqrt(rnd())*47
          const x=64+cos(a)*r,y=63+sin(a)*r*.93
          knots.push([x,y]);line(64,78,x,y,3,colors[0])
        }
        knots.sort((a,b)=>b[1]-a[1])
        for(const [x,y] of knots){
          const shade=Math.min(4,Math.max(1,Math.floor(4.5-y/35+rnd()*1.7)))
          for(let j=0;j<15;j++){
            const a=j*2.4,l=3+rnd()*11,u=x+cos(a)*l,v=y+sin(a)*l
            const col=shade+(v<y?1:0)
            line(x,y,u,v,3,colors[Math.max(0,col-2)])
            line(x-1,y-2,u-1,v-2,2,colors[col])
            if(j%3===0)dot(u-1,v-3,3,2,colors[col+1])
          }
          if(fruit&&rnd()<.15){dot(x,y,7,8,'#c94d1f');dot(x,y,6,6,'#ff9126');dot(x,y,3,2,'#ffdb4f')}
        }
      }else if(id<=11){
        // Needles run along paired side shoots. Snow rests on the upper edge,
        // exposing teal needles and warm shoots underneath each white clump.
        const winter=id>=9
        line(63,120,63,12,3,'#574235')
        for(let j=0;j<24;j++){
          const t=j/24,y=111-t*86,l=(49-t*34)*(.74+rnd()*.38)
          for(const d of [-1,1]){
            const u=64+d*l,v=y-9-rnd()*10
            line(64,y,u,v,3,needles[1])
            for(let k=0;k<23;k++){
              const f=k/23,x=64+(u-64)*f,h=y+(v-y)*f
              const tip=x+d*(2+rnd()*6),top=h-4-rnd()*10
              line(x,h,tip,h+6,2,needles[j%2])
              line(x,h,tip,top,2,needles[2+Math.floor(rnd()*3)])
              if(k%2===0)dot(tip,top,2,3,needles[4+j%2])
              if(winter&&j%4!==0&&f<.91&&rnd()>.12){
                dot(x-2,h-7,6,9,snow[2]);dot(x-2,h-10,6,8,snow[4]);dot(x-2,h-12,5,4,snow[5+(j%3===0?1:0)])
              }
            }
          }
        }
      }else{
        // Distant silhouette, drawn with the same leaf/needle ink.
        const fir=id!==12,pal=id===15?snow:fir?needles:leaves
        dot(62,23,5,100,'#593837')
        for(let i=0;i<350;i++){
          const t=rnd(),h=fir?96-85*t:79-65*t
          const w=(fir?(1-t)*46:42*Math.sin(t*PI)**.46)*rnd(),x=62+w*(i%2?1:-1)
          line(63,h,x,h+(fir?10:1),3,pal[1+i%3])
          dot(x-4,h+(fir?5:-4),7,8,pal[2+i%4])
        }
      }
      c.restore()
    }
    sheet=new T.CanvasTexture(canvas);sheet.colorSpace=T.SRGBColorSpace
    sheet.magFilter=T.NearestFilter;sheet.minFilter=T.LinearMipmapLinearFilter
    return sheet
  }
  const mats=new WeakMap()
  function material(T,base){
    if(mats.has(base))return mats.get(base)
    const m=base.clone()
    m.map=texture(T);m.alphaTest=.31;m.side=T.DoubleSide;m.vertexColors=true;m.flatShading=false
    m.onBeforeCompile=base.onBeforeCompile
    const key=base.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-bough-1'
    mats.set(base,m);return m
  }
  function geometry(T,kind,h,lod,seed=640,snow=false){
    const rnd=rng(seed),positions=[],uv=[],rgb=[],idx=[],normal=[],col=new T.Color()
    const fir=['fir','pine','larch','dwarf','cypress'].includes(kind),slim=kind==='cypress',birch=kind==='birch'
    const tint=({maple:0xff7943,autumn:0xffaa4c,larch:0xffb355,birch:0xe9ffab,pine:0xabeed7,cypress:0x9aca9c,oak:0xa0ceaf})[kind]||0xffffff
    const autumn=['maple','autumn','larch'].includes(kind)
    const span=h*(slim?.135:kind==='pine'?.267:kind==='dwarf'?.44:fir?.32:birch?.255:.36)
    const tilt=(kind==='pine'?.116:.064)*(rnd()*2-1)
    function vertex(p,n,tile,x,y,ink,b){
      positions.push(...p);normal.push(...n);uv.push(((tile%4)+.04+x*.92)/4,1-(Math.floor(tile/4)+.04+(1-y)*.92)/4)
      col.setHex(ink)
      if(autumn&&tile>=3){col.r*=4.45;col.g*=.85}
      rgb.push(col.r*b,col.g*b,col.b*b)
      return positions.length/3-1
    }
    function quad(i,j,k,l){idx.push(i,j,k,k,j,l)}
    function axis(t){return [h*tilt*t*t,h*t,h*.021*sin(t*7)]}
    function wood(a,b,r,s,count=5,tile=0){
      const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A).normalize()
      const u=new T.Vector3(1,0,0).cross(d).normalize(),v=d.clone().cross(u)
      for(let i=0;i<=count;i++){
        const theta=2*PI*i/count,n=u.clone().multiplyScalar(cos(theta)).addScaledVector(v,sin(theta))
        const j=vertex(A.clone().addScaledVector(n,r).toArray(),n.toArray(),tile,i/count,0,0xffffff,.79)
        vertex(new T.Vector3(...b).addScaledVector(n,s).toArray(),n.toArray(),tile,i/count,1,0xffffff,1.05)
        if(i)quad(j-2,j,j-1,j+1)
      }
    }
    function card(center,a,w,v,tile,brightness,lean,arch){
      const X=sin(a),Z=cos(a),n=[.55*X,.83,.55*Z]
      const cuts=lod?1:2
      for(let j=0;j<=cuts;j++){
        const u=j/cuts,d=(u-.5)*w,r=4*u*(1-u)*arch
        const i=vertex([center[0]+Z*d+X*r,center[1]-v*.5+r*.4,center[2]-X*d+Z*r],n,tile,u,0,snow?0xffffff:tint,brightness*.73)
        vertex([center[0]+Z*d+X*(r+lean),center[1]+v*.5+r*.4,center[2]-X*d+Z*(r+lean)],n,tile,u,1,snow?0xffffff:tint,brightness*1.22)
        if(j)quad(i-2,i,i-1,i+1)
      }
    }
    if(lod===2){
      for(let i=0;i<3;i++)card([0,h*.48,0],i*PI/3,span*2.46,h*1.07,fir?snow?15:13:12,1.06,0,0)
    }else{
      const trunk=h*(birch?.025:fir?.032:.041),parts=lod?3:6
      for(let i=0;i<parts;i++)wood(axis(i?i/parts:-.1),axis((i+1)/parts),trunk*(1-i*.95/parts),trunk*(1-(i+1)*.95/parts),lod?4:8,birch?1:i?0:2)
      if(!lod)for(let s=0;s<5;s++){
        const a=s*2.4
        wood(axis(.079),[h*.13*cos(a),-.09,h*.13*sin(a)],trunk*.64,.034,4,birch?1:2)
      }
      if(fir){
        const levels=lod?6:9
        for(let j=0;j<levels;j++){
          const t=j/levels,y=(slim?.14:.24)+.73*t,count=(lod?5:9)-Math.floor(t*3)
          const b=axis(y)
          for(let i=0;i<count;i++){
            const a=2*PI*i/count+j*2.399+seed+.24*rnd(),x=sin(a),z=cos(a)
            const l=span*(1-.79*t)*(.93+rnd()*.25),down=slim?-.12*h:l*(.23+.24*rnd())
            const m=[b[0]+x*l*.49,b[1]-down*.48,b[2]+z*l*.49]
            const tile=(snow?9:7)+(i+j)%2
            // From the trunk out to the tip with a folded central rib.
            const cuts=lod?1:2
            for(let k=0;k<=cuts;k++){
              const u=k/cuts,side=(u-.5)*l*(lod?1.67:1.26),lift=Math.sin(u*PI)*l*.13
              const n=[x*.43,.87,z*.43],v=.74+t*.55+rnd()*.21
              const p=vertex([b[0]+z*side,b[1]+lift-l*.08,b[2]-x*side],n,tile,u,0,snow?0xffffff:tint,v*.74)
              vertex([b[0]+x*l+z*side,b[1]-down+lift-l*.08,b[2]+z*l-x*side],n,tile,u,1,snow?0xffffff:tint,v*1.26)
              if(k)quad(p-2,p-1,p,p+1)
            }
            if(!lod&&i%2===0)card(m,a+.83,l*.91,l*.51,tile,.86+t*.44,-l*.35,l*.12)
          }
        }
        for(let i=0;i<4;i++)card(axis(.911),i*1.57,span*.72,h*.205,snow?9:7,1.19,h*.012,.065)
      }else{
        for(let i=0;i<(lod?9:14);i++){
          const a=seed+i*2.399,t=i/(lod?9:14),X=sin(a),Z=cos(a)
          const foot=axis(.3+.48*t),mid=axis(.57+.36*t),l=(1-t*.58)*span*(.57+rnd()*.24)
          mid[0]+=X*l;mid[2]+=Z*l
          const fork=[(foot[0]+mid[0])*.5,mid[1]-.12*h,(foot[2]+mid[2])*.5]
          wood(foot,fork,trunk*.59,trunk*.3,4,birch?1:0)
          wood(fork,mid,trunk*.32,.019,3,birch?1:0)
          const r=span*(.96+rnd()*.41)
          for(let j=0;j<(lod?2:4);j++){
            const ink=snow?5:kind==='orange'&&j%2?6:3+i%2
            card(mid,a+j*1.97,r,r*.79,ink,.68+t*.7+rnd()*.25,(j%2?1:-1)*r*.45,r*.16)
          }
        }
      }
    }
    const g=new T.BufferGeometry()
    for(const [name,data,size] of [['position',positions,3],['color',rgb,3],['uv',uv,2],['normal',normal,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,size))
    g.setIndex(idx);g.userData.canopy=true
    return g
  }
  return {geometry,material,texture}
})()
