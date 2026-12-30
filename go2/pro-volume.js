// Integrate light through the air in view space, using the current frame's
// depth and directional shadow atlas. One half-size pass, no scene replay.
const ProVolume=(()=>{
  function create(T){
    const uniforms={
      proPlus:{value:false},proAir:{value:null},airEnabled:{value:false},proClip:{value:new T.Matrix4()},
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
        viewFromClip:{value:new T.Matrix4()},shadowFromView:{value:new T.Matrix4()},
        towardsSun:uniforms.proKey,radiance:{value:new T.Vector3()},
        altitude:{value:new T.Vector4()},beamLength:{value:0},bulbCount:{value:0},
        bulbs:{value:Array.from({length:6},()=>new T.Vector4())},
        bulbColor:{value:Array.from({length:6},()=>new T.Vector3())}
      }
      const mat=new T.ShaderMaterial({
        uniforms:fields,depthWrite:false,depthTest:false,
        vertexShader:`varying vec2 uv0;
          void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`
          #include <packing>
          uniform highp sampler2D surface,sunMap;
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
              float lit=0.;
              for(int i=0;i<steps;i++){
                float s=(float(i)+.12+.76*shift)*stride;
                vec3 pos=uvz+s*slope;
                float height=base+s*rise;
                float edge=max(abs(pos.x-.5),abs(pos.y-.5));
                if(edge>=.5||pos.z<=0.||pos.z>=1.||height>16.)continue;
                float blocker=unpackRGBAToDepth(texture2D(sunMap,pos.xy));
                float open=smoothstep(-.00024,.00013,blocker-pos.z);
                float mist=exp2(-.38*max(0.,height-.5));
                lit+=open*mist*(1.-smoothstep(.41,.5,edge));
              }
              float forward=max(0.,dot(-toEye,towardsSun));
              // Leave the umbra clear. The exposed length controls shaft
              // intensity, with stronger forward scattering at low sun.
              float transmission=1.-exp(-.22*lit*stride);
              float beam=transmission*(.24+.76*smoothstep(.22,.80,transmission));
              energy+=radiance*beam*(.78+1.82*pow(forward,6.));
            }
            // Square-root encoding preserves dim gradients on RGBA8 devices.
            gl_FragColor=vec4(sqrt(clamp(energy,0.,1.)),log2(1.-p.z)/8.);
          }`
      })
      const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
      mesh.frustumCulled=false;scene.add(mesh)
    }
    function disable(){
      uniforms.airEnabled.value=false;uniforms.proAir.value=null
      if(!target)return
      target.dispose()
      scene.children[0].geometry.dispose()
      scene.children[0].material.dispose()
      target=scene=quad=fields=null
    }
    function draw(renderer,world,camera,depth,width,height,options={}){
      uniforms.airEnabled.value=false
      uniforms.proClip.value.copy(camera.projectionMatrix)
      uniforms.proTint.value.set(0,0,0)
      if(failed)return
      const light=world.children.find(l=>l.isDirectionalLight&&l.castShadow&&l.visible)
      const sun=renderer.shadowMap.enabled?light?.shadow.map?.texture:null
      const {indoor=false,clouds=0,forest=0,sources=[],pulses=[]}=options
      if(!sun&&!sources.length&&!pulses.some(p=>Math.abs(p.w)>.001))return
      if(!target)allocate()
      const f=fields
      f.viewFromClip.value.copy(camera.projectionMatrixInverse)
      f.surface.value=depth;f.orthographic.value=!!camera.isOrthographicCamera
      f.beamLength.value=0;f.sunMap.value=sun||null
      if(sun){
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
    return {uniforms,draw,disable,get healthy(){return !failed},fail(){failed=true},reset(){failed=false}}
  }
  return {create}
})()
