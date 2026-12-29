// A tileable height field, its two derivatives and the wetness mask share a sampler.
// It is created only on first visiting an interior and reused by every floor.
const StoneLight=(()=>{
  let sheet
  function mineral(T){
    if(sheet)return sheet
    const n=256,N=n*n,pix=new Uint8Array(N*4),relief=new Float32Array(N)
    let seed=8182
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const field=Float32Array.from({length:N},rnd)
    function noise(x,y,b){
      const X=Math.floor(x),Y=Math.floor(y),m=b-1
      const a=(X&m)+n*(Y&m),c=((X+1)&m)+n*(Y&m)
      const u=x-X,v=y-Y
      return (field[a]*(1-u)+field[c]*u)*(1-v)+(field[(a+n)% (b*n)]*(1-u)+field[(c+n)%(b*n)]*u)*v
    }
    const byte=x=>Math.min(255,Math.max(0,Math.round(255*x)))
    for(let i=0;i<N;i++){
      const x=i%n/n,y=(i>>8)/n
      const mass=noise(x*4,y*4,4),bend=noise(x*8,y*8,8),grit=noise(x*32,y*32,32)
      const strata=noise(x*16+bend*3,y*16+mass*6,16)
      const split=Math.max(0,1-Math.abs(strata-.5)*29)
      const flake=noise(x*64,y*64,64)*.16+rnd()*.16
      const h=mass*.17+grit*.22+strata*.23+flake+.03-.21*split
      relief[i]=h;pix[i*4]=byte(h);pix[i*4+3]=byte(mass*.65+grit*.18+bend*.22)
    }
    for(let i=0;i<N;i++){
      pix[i*4+1]=byte(.5+1.5*(relief[i]-relief[(i&~255)|((i+1)&255)]))
      pix[i*4+2]=byte(.5+1.5*(relief[i]-relief[(i+n)%N]))
    }
    sheet=new T.DataTexture(pix,n,n)
    sheet.wrapS=sheet.wrapT=T.RepeatWrapping
    sheet.generateMipmaps=true
    sheet.minFilter=T.LinearMipmapLinearFilter;sheet.magFilter=T.LinearFilter
    sheet.needsUpdate=true
    return sheet
  }
  function keep(T){
    const uniforms={roomOrigin:{value:new T.Vector3()},roomSize:{value:new T.Vector2()},
      hallClock:{value:0},wetRock:{value:null},walkers:{value:Array.from({length:7},()=>new T.Vector3())}}
    // Use the reflected viewing ray to sample the sconce plane. No extra scene
    // render, cube maps or per-sconce shadow maps, including in photo mode.
    function paint(mat){
      mat.customProgramCacheKey=()=>'vault-slate-3'
      mat.onBeforeCompile=s=>{
        uniforms.wetRock.value=mineral(T)
        Object.assign(s.uniforms,uniforms)
        s.vertexShader='varying vec3 hallP;uniform vec3 roomOrigin;\n'+s.vertexShader.replace('#include <project_vertex>',`
          hallP=(modelMatrix*vec4(transformed,1.)).xyz-roomOrigin;
          #include <project_vertex>`)
        s.fragmentShader=`
          varying vec3 hallP;
          uniform float hallClock;
          uniform sampler2D wetRock;
          uniform vec2 roomSize;
          uniform vec3 walkers[7];
          float firePulse(float i){
            return .95+.063*sin(hallClock*7.+i)+.048*sin(13.*hallClock+i*6.);
          }
          `+s.fragmentShader.replace('#include <opaque_fragment>',`
          float gloss=0.;
          vec3 P=hallP;
          vec3 N=normalize(cross(dFdx(P),dFdy(P))+vec3(1.e-7));
          vec2 uv=abs(N.y)>.58?P.xz:vec2(abs(N.x)>.58?P.z:P.x,P.y);
          vec4 stone=texture2D(wetRock,uv*.3125);
          float detail=texture2D(wetRock,uv*.87).r;
          vec2 reach=roomSize-abs(P.xz);
          if(min(reach.x,reach.y)>-.36){
            bool slab=abs(P.y+.003)<.008&&N.y>.72;
            float wet=smoothstep(.22,.77,stone.a+.26*(detail-.45));
            float chip=stone.r+.46*detail-.64;
            vec3 tint=diffuseColor.rgb;
            vec2 lamps=vec2(roomSize.x-.67,3.35);
            vec3 bounce=vec3(0.);
            float pulse=0.;
            for(int j=0;j<4;j++){
              vec2 at=lamps*vec2(j<2?-1.:1.,j==0||j==2?-1.:1.);
              vec3 delta=vec3(at.x,2.,at.y)-P;
              float d2=dot(delta,delta);
              float f=firePulse(float(j));
              float strength=f*(.28+.86*max(0.,dot(N,normalize(delta))))/(1.+d2*.34);
              bounce+=vec3(4.,1.64,.52)*strength;
              pulse+=f/(1.+d2*d2*.63);
            }
            vec2 windowPos=vec2(1.63,-1.75);
            vec2 moon=P.xz-windowPos;
            float pool=1./(1.+dot(moon*vec2(.51,.28),moon*vec2(.51,.28)));
            vec3 blue=vec3(.39,.73,1.32)*pool;
            float edge=smoothstep(-.1,2.1,min(reach.x,reach.y));
            outgoingLight=outgoingLight*vec3(.78,.69,.76)+tint*(bounce+blue)+pulse*vec3(.46,.13,.025);
            outgoingLight*=clamp(.98+chip*1.52,.46,1.58)*mix(.65,1.,edge);
            if(slab){
              vec2 f=fract(P.xz);
              vec2 lip=min(f,1.-f);
              float joint=min(lip.x,lip.y)+chip*.036;
              vec2 bevel=(step(f,vec2(.5))*2.-1.)*(1.-smoothstep(.0,.052,lip));
              vec3 V=normalize(vViewPosition*mat3(viewMatrix));
              vec2 slope=(stone.gb-.5)*mix(.32,.104,wet)+bevel*.087;
              vec2 ray=V.xz/max(.33,V.y)-slope*2.;
              vec2 reflected=P.xz-ray*2.;
              vec2 D=abs(reflected)-lamps;
              float m=dot(D,D*vec2(1.,.51));
              float star=1./(1.+m*4.);
              float glow=1./(1.+m*.49);
              vec2 streak=(P.xz-windowPos-ray*2.7)*vec2(.79,.33);
              float shaft=1./(1.+dot(streak,streak));
              vec3 shine=vec3(1.,.402,.104)*(glow*.42+star*.94)*firePulse(sign(P.x))
                         +vec3(.122,.36,.78)*(shaft*.51+shaft*shaft*.32);
              float contact=1.;
              for(int i=0;i<7;i++){
                vec3 actor=walkers[i];
                vec2 offset=P.xz-actor.xy;
                float r=dot(offset,offset);
                vec2 tail=offset-ray*.56*actor.z;
                contact*=1.-actor.z*.74/(1.+r*r*19.);
                shine*=1.-actor.z*.59/(1.+dot(tail,tail)*4.);
              }
              outgoingLight=outgoingLight*(.84-.18*wet)+shine*(.17+.77*wet)*clamp(.93+chip*3.,.18,1.67);
              gloss=wet*smoothstep(.009,.051,joint)*.88;
              outgoingLight*=contact*(.45+.55*smoothstep(.007,.036,joint));
              outgoingLight+=max(0.,dot(bevel,vec2(.52,-.4)))*(.026+bounce*.074);
            }
          }
          #include <opaque_fragment>`)
        if(typeof KordaPro!=='undefined')KordaPro.coating(s,'gloss')
      }
    }
    function update(room,origin,hero,enemies,time){
      uniforms.hallClock.value=time
      uniforms.roomOrigin.value.copy(origin);uniforms.roomSize.value.set(room.w*.5,room.d*.5)
      const list=uniforms.walkers.value
      let i=0
      const mark=(p,r)=>list[i++].set(p.x-origin.x,p.z-origin.z,r)
      mark(hero,1)
      for(const g of enemies)if(g.hp&&i<list.length)mark(g.p,g.big?1.19:.85)
      while(i<list.length)list[i++].set(0,0,0)
    }
    // Soft edges and animated filaments within one bounded additive volume.
    const ray=new T.Mesh(new T.CylinderGeometry(.42,1.39,1,16,1,true),new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms,
      vertexShader:`varying vec2 v;varying float facing;
        void main(){v=uv;facing=abs(normalize(normalMatrix*normal).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;varying float facing;uniform float hallClock;
        void main(){
          float veil=.74+.15*sin(v.x*119.+hallClock*.38)+.08*sin(v.x*239.-hallClock*.26);
          float opacity=veil*facing*facing*smoothstep(0.,.21,v.y)*(1.-smoothstep(.68,1.,v.y));
          gl_FragColor=vec4(.26,.55,1.,.23*opacity);
        }`
    }))
    function shaft(stage,origin){
      ray.position.copy(origin);ray.position.x+=1.02;ray.position.y+=3.21;ray.position.z-=2.38
      ray.scale.set(1,7.36,1);ray.rotation.set(-.19,0,.19);stage.add(ray)
    }
    return {paint,update,shaft}
  }
  return {mineral,keep}
})()
