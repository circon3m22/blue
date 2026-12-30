// A bounded ring of grass around the viewer. Keep the patch coordinates
// stable on camera turns and generate only the newly exposed tiles on foot.
const Meadow=(()=>{
  function seed(i,j){
    let h=Math.imul(i,27644437)^Math.imul(j,89665439)^796781
    return ()=>((h=Math.imul(h,1664525)+1013904223>>>0)/4294967296)
  }
  function blades(T,n){
    const p=[],ink=[],norm=[],ids=[],tip=[],rnd=seed(2,277)
    for(let i=0;i<n;i++){
      const a=6.28*rnd(),r=.68*Math.sqrt(rnd()),x=r*Math.cos(a),z=r*Math.sin(a)
      const yaw=a+rnd()*2.2,u=Math.cos(yaw),v=Math.sin(yaw)
      const w=.013+rnd()*.021,h=.134+rnd()*.247,l=h*(.17+.46*rnd()),b=.64+.5*rnd()
      function edge(t,s,y,g){
        p.push(x+u*s+l*v*t*t,h*t,z+v*s-l*u*t*t)
        norm.push(v*.34,.94,-u*.34)
        tip.push(t)
        ink.push(y*b,g*b,.21*b*(.24+t))
      }
      edge(0,-w,.12,.19);edge(0,w,.15,.25)
      edge(.58,-w*.65,.47,.71);edge(.58,w*.65,.56,.81)
      edge(1,0,1.05,1.11)
      const k=i*5
      ids.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
    }
    const geo=new T.BufferGeometry()
    for(const [name,data,size] of [['position',p,3],['normal',norm,3],['color',ink,3],['blade',tip,1]])
      geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
    geo.setIndex(ids)
    return geo
  }
  // Day butterflies, pollen and fireflies share a depth-tested point batch.
  function life(T,scene,uniforms){
    const geo=new T.BufferGeometry()
    const pos=new T.Float32BufferAttribute(new Float32Array(192*3),3)
    geo.setAttribute('position',pos)
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`
      uniform vec3 fieldEye;
      uniform float fieldTime,lightDay,radius,weather,scalePx;
      varying vec3 state;
      void main(){
        float phase=dot(position.xz,vec2(.72,.39));
        float rnd=fract(phase*6.37);
        float t=fieldTime+phase;
        vec3 p=position+vec3(sin(t*1.12)*.71,.55+.23*sin(t*1.77)+.6*rnd,cos(t*.87)*.81);
        float strength=(1.-smoothstep(radius*.54,radius,length(p.xz-fieldEye.xz)))*(1.-weather);
        float wing=step(.73,rnd)*smoothstep(.21,.6,lightDay);
        state=vec3(strength,wing*max(.14,abs(cos(t*10.))),rnd);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float px=scalePx*projectionMatrix[1][1]/max(1.,gl_Position.w);
        gl_PointSize=clamp(px*mix(mix(.16,.047,lightDay),.21,wing),1.6,22.);
      }`,
      fragmentShader:`
      varying vec3 state;
      uniform float lightDay,fieldTime;
      void main(){
        if(state.x<=.01)discard;
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        float glow=.73+.27*sin(fieldTime*3.1+state.z*22.);
        vec3 c=mix(vec3(.86,1.,.21),vec3(1.,.88,.47),lightDay);
        float alpha=(1.-smoothstep(.04,1.,r))*glow*(1.-lightDay*.41);
        if(state.y>.05){
          vec2 w=vec2(abs(uv.x)/state.y,uv.y);
          float d=min(length((w-vec2(.48,-.28))*vec2(1.,.89)),length((w-vec2(.33,.31))*vec2(1.35,1.1)));
          if(d>.448)discard;
          c=d>.356||w.x<.104?vec3(.113,.044,.081):state.z>.875?vec3(1.,.39,.039):vec3(.225,.75,.98);
          if(d<.155)c+=.27;
          alpha=1.;
        }
        gl_FragColor=vec4(c,state.x*alpha);
        #include <colorspace_fragment>
      }`
    })
    const points=new T.Points(geo,mat)
    points.name='Корда · бабочки и светляки';points.frustumCulled=false;scene.add(points)
    return {points,pos}
  }
  function create(T,scene,height,cover,clock,sky,mobile){
    const radius=mobile?14:21,cache=new Map(),cell=1.11,step=5*cell
    const cap=mobile?820:1610
    const uni={fieldEye:{value:new T.Vector3()},fieldTime:clock,weather:{value:0},lightDay:{value:1},
      radius:{value:radius},scalePx:{value:1},parting:{value:0}}
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uni)
      s.vertexShader='uniform vec3 fieldEye; uniform float radius,fieldTime,weather,parting; attribute float blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        vec3 transformed=position;
        vec2 root=instanceMatrix[3].xz;
        vec2 d=root+mat2(instanceMatrix[0].xz,instanceMatrix[2].xz)*position.xz-fieldEye.xz;
        float fieldFade=1.-smoothstep(radius*.63,radius,length(d));
        float sway=sin(dot(root,vec2(.71,.34))+fieldTime*2.7)+.4*sin(root.y*2.8+fieldTime*4.8);
        float bend=(1.-smoothstep(.28,.92,length(d)))*parting;
        vec2 drift=(vec2(.043,.024)*sway*(1.+weather)+.23*d*bend)*blade*blade*fieldFade;
        transformed.xz+=vec2(dot(instanceMatrix[0].xz,drift),dot(instanceMatrix[2].xz,drift));
        transformed.y*=fieldFade*(1.-bend*.57);
      `)
    }
    const grass=new T.InstancedMesh(blades(T,mobile?32:44),mat,cap)
    grass.name='Корда · луговая трава';grass.receiveShadow=true;grass.frustumCulled=false
    grass.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(grass)
    const {points,pos}=life(T,scene,uni)
    function tile(i,j){
      const rnd=seed(i,j),rows=[]
      for(let k=0;k<25;k++){
        const x=i*step+cell*(k%5+.27+.46*rnd()),z=j*step+cell*(Math.floor(k/5)+.27+.46*rnd())
        const y=height(x,z),tone=cover(x,z,y)
        if(!tone)continue
        const dx=height(x+.5,z)-height(x-.5,z),dz=height(x,z+.5)-height(x,z-.5)
        if(dx*dx+dz*dz>.57)continue
        const a=rnd()*6.28,u=Math.cos(a),v=Math.sin(a)
        const h=(.68+rnd()*.53)*(.91+.21*Math.cos(x*.79+z*.52)),m=new T.Matrix4()
        m.set(u,0,-v,x,dx*u+dz*v,h,dz*u-dx*v,y-.038,v,0,u,z,0,0,0,1)
        rows.push({m,x,y,z,color:new T.Color(tone).multiplyScalar(.78+rnd()*.37),insect:rnd()<.086})
      }
      return rows
    }
    let oldX,oldZ
    return (p,walk,hide,pixels)=>{
      grass.visible=points.visible=!hide&&p.y<99
      if(!grass.visible)return
      uni.fieldEye.value.copy(p);uni.parting.value=Number(walk)
      uni.lightDay.value=sky.solar.x;uni.weather.value=Math.min(1,sky.rain.x)
      uni.scalePx.value=pixels*.5
      const x=Math.floor(p.x),z=Math.floor(p.z)
      if(oldX===x&&oldZ===z)return
      oldX=x;oldZ=z
      const reach=radius+1.6
      let n=0,f=0
      const used=new Set()
      for(let i=Math.floor((x-reach)/step);i<=Math.floor((x+reach+1)/step);i++)
      for(let j=Math.floor((z-reach)/step);j<=Math.floor((z+reach+1)/step);j++){
        const id=i*8192+j
        used.add(id)
        if(!cache.has(id))cache.set(id,tile(i,j))
        for(const row of cache.get(id)){
          if(n>=cap||(row.x-x-.5)**2+(row.z-z-.5)**2>reach*reach)continue
          grass.setMatrixAt(n,row.m);grass.setColorAt(n++,row.color)
          if(row.insect&&f<pos.count)pos.setXYZ(f++,row.x,row.y,row.z)
        }
      }
      for(const id of cache.keys())if(!used.has(id))cache.delete(id)
      if(walk&&typeof FieldBook!=='undefined'){
        if(n)FieldBook.mark('grass')
        for(let i=0;i<f&&sky.rain.x<.9;i++){
          const phase=(pos.getX(i)*.72+pos.getZ(i)*.39)*6.37
          if(phase-Math.floor(phase)>.73&&sky.solar.x>.6)FieldBook.mark('butterfly')
          else if(sky.solar.x<.21)FieldBook.mark('firefly')
        }
      }
      grass.count=n
      if(n){grass.instanceMatrix.needsUpdate=true;grass.instanceColor.needsUpdate=true}
      points.geometry.setDrawRange(0,f);pos.needsUpdate=true
    }
  }
  return {create,blades}
})()
