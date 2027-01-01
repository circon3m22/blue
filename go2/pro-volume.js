// Integrate light through the air in view space, using the current frame's
// depth and directional shadow atlas. One half-size pass, no scene replay.
const ProVolume=(()=>{
  function create(T){
    const uniforms={
      proPlus:{value:false},proAir:{value:null},airEnabled:{value:false},proClip:{value:new T.Matrix4()},
      proSun:{value:null},proShadow:{value:new T.Matrix4()},proSunEnabled:{value:false},
      proUp:{value:new T.Vector3()},proBloom:{value:null},proGlowEnabled:{value:false},proIndoor:{value:false},
      proBulbs:{value:Array.from({length:6},()=>new T.Vector4())},
      proEmission:{value:Array.from({length:6},()=>new T.Vector3())},proCount:{value:0},
      proKey:{value:new T.Vector3()},proTint:{value:new T.Vector3()}
    }
    let target,scene,quad,fields,failed=false
    const tmp=new T.Vector3(),eye=new T.Vector3()
    function allocate(){
      target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
      target.texture.name='GO2 · scattered light and distance'
      scene=new T.Scene()
      quad=new T.OrthographicCamera(-1,1,1,-1,0,1)
      fields={
        highQuality:uniforms.proPlus,surface:{value:null},sunMap:{value:null},orthographic:{value:false},
        viewFromClip:{value:new T.Matrix4()},shadowFromView:uniforms.proShadow,
        wetSurface:{value:null},useWetSurface:{value:false},
        towardsSun:uniforms.proKey,radiance:{value:new T.Vector3()},
        altitude:{value:new T.Vector4()},beamLength:{value:0},bulbCount:uniforms.proCount,bulbs:uniforms.proBulbs,bulbColor:uniforms.proEmission
      }
      const mat=new T.ShaderMaterial({
        uniforms:fields,depthWrite:false,depthTest:false,
        vertexShader:`varying vec2 uv0;
          void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`
          #include <packing>
          uniform highp sampler2D surface,sunMap,wetSurface;
          uniform bool useWetSurface;
          uniform mat4 viewFromClip,shadowFromView;
          uniform bool orthographic,highQuality;
          uniform vec3 radiance,towardsSun;
          uniform vec4 altitude;
          uniform float beamLength;
          uniform int bulbCount;
          uniform vec4 bulbs[6];
          uniform vec3 bulbColor[6];
          varying vec2 uv0;
          // A finite light volume terminates at the first visible surface.
          // Integrate an inverse-square kernel along that segment analytically.
          vec3 localLight(vec3 end,vec3 toEye,float lengthToEye){
            vec3 sum=vec3(0.);
            for(int i=0;i<6;i++){
              if(i>=bulbCount)break;
              vec3 delta=bulbs[i].xyz-end;
              float t=dot(delta,toEye),r=bulbs[i].w;
              vec3 perp=delta-t*toEye;
              float d2=dot(perp,perp);
              if(d2>=r*r||t< -r||t>lengthToEye+r)continue;
              float halfChord=sqrt(r*r-d2);
              float lo=max(-halfChord,-t),hi=min(halfChord,lengthToEye-t);
              if(hi<=lo)continue;
              float width=sqrt(d2+.085);
              float energy=(atan(hi/width)-atan(lo/width))/width-(hi-lo)/(r*r+.085);
              sum+=max(0.,energy)*bulbColor[i];
            }
            return sum;
          }
          void main(){
            float d=texture2D(surface,uv0).r;
            vec4 h=viewFromClip*vec4(uv0*2.-1.,d*2.-1.,1.);
            vec3 p=h.xyz/max(.000001,h.w);
            if(useWetSurface){
              vec4 wet=texture2D(wetSurface,uv0);
              float z=dot(wet.gb,vec2(255.*256.,255.))/512.;
              if(wet.r>.5&&z>0.&&z< -p.z){
                if(orthographic)p.z=-z;
                else p*=z/-p.z;
              }
            }
            float eyeDistance=orthographic?-p.z:length(p);
            vec3 toEye=orthographic?vec3(0.,0.,1.):normalize(-p);
            // Keep the near section of a long ray, including when it ends on sky.
            float lengthToEye=min(eyeDistance,85.);
            vec3 end=p+toEye*(eyeDistance-lengthToEye);
            vec3 energy=localLight(end,toEye,lengthToEye);
            if(beamLength>0.){
              float travel=min(lengthToEye,beamLength);
              // Top-down cameras start well above the actors. Integrate near
              // the ground instead of filling the full lens-to-floor distance.
              vec3 start=end+toEye*max(0.,lengthToEye-travel)*(orthographic?0.:.73);
              vec3 uvz=(shadowFromView*vec4(start,1.)).xyz;
              vec3 slope=mat3(shadowFromView)*toEye;
              float base=dot(altitude,vec4(start,1.)),rise=dot(altitude.xyz,toEye);
              int steps=highQuality?${KordaPro.desktop?44:24}:${KordaPro.desktop?24:14};
              float stride=travel/float(steps);
              float shift=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
              float lit=0.,shadowed=0.;
              for(int i=0;i<steps;i++){
                float s=(float(i)+.12+.76*shift)*stride;
                vec3 pos=uvz+s*slope;
                float height=base+s*rise;
                float edge=max(abs(pos.x-.5),abs(pos.y-.5));
                if(edge>=.5||pos.z<=0.||pos.z>=1.||height>16.)continue;
                float blocker=unpackRGBAToDepth(texture2D(sunMap,pos.xy));
                float open=smoothstep(-.00024,.00013,blocker-pos.z);
                float mist=exp2(-.38*max(0.,height-.5));
                float density=mist*(1.-smoothstep(.41,.5,edge));
                lit+=open*density;
                shadowed+=(1.-open)*density;
              }
              float forward=max(0.,dot(-toEye,towardsSun));
              // Leave the umbra clear. The exposed length controls shaft
              // intensity, with stronger forward scattering at low sun.
              float transmission=1.-exp(-.22*lit*stride);
              float beam=transmission*(.24+.76*smoothstep(.22,.80,transmission));
              // A shaft needs a gap between blockers. Keep fully open
              // beaches clear; accentuate light cutting through the canopy.
              if(highQuality){
                float aperture=smoothstep(.15,2.6,shadowed*stride);
                beam*=.62+aperture*1.72;
              }
              energy+=radiance*beam*(.78+1.82*pow(forward,6.));
            }
            // Square-root encoding preserves dim gradients on RGBA8 devices.
            gl_FragColor=vec4(sqrt(clamp(energy,0.,1.)),log2(1.-p.z)/8.);
          }`
      })
      const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
      mesh.frustumCulled=false;scene.add(mesh)
    }
    // One bounded, quarter-size HDR highlight extraction. Use the GPU's
    // filtered mip chain for the wide lens lobes instead of 32 sparse taps
    // at full resolution. No scene replay or floating point filter support.
    let glow,stage
    function releaseGlow(){
      uniforms.proBloom.value=null
      if(!glow)return
      glow.dispose()
      stage.children[0].geometry.dispose()
      stage.children[0].material.dispose()
      glow=stage=null
    }
    function highlights(renderer,color,width,height){
      if(!glow){
        glow=new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:true,
          minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter})
        glow.texture.name='GO2 · PRO+ highlight pyramid'
        const material=new T.ShaderMaterial({
          depthTest:false,depthWrite:false,uniforms:{source:{value:null},stepUV:{value:new T.Vector2()}},
          vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader:`
            varying vec2 st;
            uniform highp sampler2D source;
            uniform vec2 stepUV;
            vec3 highlight(vec2 uv){
              vec3 c=clamp(texture2D(source,uv).rgb,0.,6.);
              float peak=max(c.r,max(c.g,c.b));
              float energy=mix(dot(c,vec3(.2126,.7152,.0722)),peak,.53);
              // Retain small saturated flames. Suppress broad diffuse whites.
              return c*(.21*smoothstep(.55,1.15,energy)+.79*smoothstep(.92,2.4,energy));
            }
            void main(){
              vec3 sum=vec3(0.);
              for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
                sum+=highlight(st+vec2(float(i),float(j))*stepUV);
              }
              gl_FragColor=vec4(sqrt(clamp(sum/36.,0.,1.)),1.);
            }`
        })
        stage=new T.Scene()
        const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
        mesh.frustumCulled=false;stage.add(mesh)
      }
      const scale=Math.min(.25,640/width,360/height)
      glow.setSize(Math.ceil(width*scale),Math.ceil(height*scale))
      const params=stage.children[0].material.uniforms
      params.source.value=color
      params.stepUV.value.set(.34/glow.width,.34/glow.height)
      const previous=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(glow);renderer.render(stage,quad)
      }finally{renderer.setRenderTarget(previous)}
      uniforms.proBloom.value=glow.texture;uniforms.proGlowEnabled.value=!failed
    }
    function clearFrame(){
      uniforms.proGlowEnabled.value=false
      uniforms.proSunEnabled.value=false;uniforms.proSun.value=null
      uniforms.proCount.value=0;uniforms.proBloom.value=null
      uniforms.airEnabled.value=false;uniforms.proAir.value=null
      uniforms.proKey.value.set(0,0,0);uniforms.proTint.value.set(0,0,0)
    }
    function disable(){
      releaseGlow();clearFrame()
      if(!target)return
      target.dispose()
      scene.children[0].geometry.dispose()
      scene.children[0].material.dispose()
      target=scene=quad=fields=null
    }
    const suns=new WeakMap()
    function sunOf(world){
      const cached=suns.get(world)
      if(cached&&cached.parent===world&&cached.castShadow&&cached.visible)return cached
      const list=world.children
      for(let i=0;i<list.length;i++){
        const child=list[i]
        if(child.isDirectionalLight&&child.castShadow&&child.visible){suns.set(world,child);return child}
      }
      suns.delete(world)
      return null
    }
    function draw(renderer,world,camera,depth,width,height,options={}){
      clearFrame()
      const plus=uniforms.proPlus.value
      if(!plus||!options.color||renderer.economy)releaseGlow()
      uniforms.proClip.value.copy(camera.projectionMatrix)
      uniforms.proUp.value.set(0,1,0).transformDirection(camera.matrixWorldInverse)
      uniforms.proIndoor.value=!!options.indoor
      if(failed)return
      const light=sunOf(world)
      const sun=renderer.shadowMap.enabled?light?.shadow.map?.texture:null
      const {indoor=false,clouds=0,forest=0,sources=[],pulses=[]}=options
      const hasLight=sun||sources.length||pulses.some(p=>Math.abs(p.w)>.001)
      const bloom=plus&&options.color&&!renderer.economy
      if(!hasLight&&!bloom)return
      if(!target)allocate()
      if(bloom)highlights(renderer,options.color,width,height)
      if(!hasLight||failed)return
      const f=fields
      f.viewFromClip.value.copy(camera.projectionMatrixInverse)
      f.wetSurface.value=plus?options.water||null:null
      f.useWetSurface.value=!!f.wetSurface.value
      f.surface.value=depth;f.orthographic.value=!!camera.isOrthographicCamera
      f.beamLength.value=0;f.sunMap.value=sun||null
      if(sun){
        uniforms.proSunEnabled.value=plus
        uniforms.proSun.value=plus?sun:null
        f.shadowFromView.value.multiplyMatrices(light.shadow.matrix,camera.matrixWorld)
        const m=camera.matrixWorld.elements
        const base=light.target.getWorldPosition(tmp)
        f.altitude.value.set(m[1],m[5],m[9],m[13]-base.y)
        const dir=light.getWorldPosition(eye).sub(base).normalize()
        const low=1-Math.max(0,dir.y)
        const power=indoor?.028:(.038+.091*forest+.053*low)*(1-.66*clouds)
        const tint=light.color
        uniforms.proTint.value.set(tint.r,tint.g,tint.b).multiplyScalar(Math.min(1.25,light.intensity*.39))
        f.radiance.value.copy(uniforms.proTint.value).multiplyScalar(power)
        f.towardsSun.value.copy(dir).transformDirection(camera.matrixWorldInverse)
        f.beamLength.value=indoor?8:camera.isOrthographicCamera?13:24
      }
      let n=0
      function add(x,y,z,radius,r,g,b,strength){
        if(n===6)return
        tmp.set(x,y,z).applyMatrix4(camera.matrixWorldInverse)
        f.bulbs.value[n].set(tmp.x,tmp.y,tmp.z,radius)
        f.bulbColor.value[n++].set(r,g,b).multiplyScalar(strength)
      }
      for(const p of pulses){
        if(Math.abs(p.w)<.001)continue
        const flash=p.w<0
        add(p.x,p.y,p.z,2.4,1,flash?.9:.34,flash?1:.061,.048*Math.abs(p.w))
      }
      for(const q of sources){
        if(!q.visible)continue
        const p=q.getWorldPosition(eye),c=q.color||q.material.color
        const intensity=q.isPointLight?Math.min(.035,q.intensity*.001):.017*q.scale.x
        add(p.x,p.y,p.z,2.9,c.r,c.g,c.b,intensity)
      }
      f.bulbCount.value=n
      const divisor=uniforms.proPlus.value?(KordaPro.desktop?1.5:1.75):2
      target.setSize(Math.ceil(width/divisor),Math.ceil(height/divisor))
      const previous=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(target);renderer.render(scene,quad)
      }finally{renderer.setRenderTarget(previous)}
      uniforms.proAir.value=target.texture
      uniforms.airEnabled.value=!failed
    }
    return {uniforms,draw,disable,get healthy(){return !failed},fail(){failed=true;clearFrame()},reset(){failed=false}}
  }
  return {create}
})()
