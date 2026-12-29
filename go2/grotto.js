// The same cells drive the path finder, silhouettes and ambient occlusion.
const Grotto=(()=>{
  function shelf(tri,x,z,height,phase){
    const c=[0x302d46,0x535064,0x474563,0x737188,0x41415c]
    let last
    for(let i=0;i<5;i++){
      const row=[]
      for(let j=0;j<7;j++){
        const a=j*Math.PI*2/7,s=Math.sin(phase*7+a*3)
        const r=[.89,.78,.87,.66,.42][i]*(1+.17*s)
        row.push([x+r*Math.cos(a)+i*.033,height*([-.15,.37,.45,.82,.96][i]+.077*s)+.018*Math.cos(a),z+r*Math.sin(a)])
      }
      if(i)for(let j=0;j<7;j++){
        const k=(j+1)%7
        tri(c[i-1],last[j],row[j],row[k]);tri(c[i-1],last[j],row[k],last[k])
      }
      last=row
    }
    for(let j=0;j<7;j++)tri(c[4],last[j],last[(j+1)%7],[x+.11,height*1.04,z])
  }
  function finish(T,cavern,origin,torch,clock,grid,n,key,crystals){
    const material=cavern.material=cavern.material.clone()
    // Bake scattered light and edge shade once on a two-samples-per-metre map.
    const size=n*2,data=new Uint8Array(size*size*4)
    for(let i=0;i<size*size;i++){
      const x=(i%size+.5)*.5-48,z=(Math.floor(i/size)+.5)*.5-48
      let sky=0
      for(let j=0;j<12;j++)sky+=grid[key(x+1.6*Math.cos(j*2.4),z+1.6*Math.sin(j*2.4))]||0
      data[4*i+3]=sky*21
    }
    for(const [x,z,rgb] of crystals){
      const X=(x+48)*2,Z=(z+48)*2
      for(let a=Math.floor(X)-8;a<=X+8;a++)for(let b=Math.floor(Z)-8;b<=Z+8;b++){
        if(a<0||b<0||a>=size||b>=size)continue
        const k=4*(a+b*size),d2=(a+.5-X)**2+(b+.5-Z)**2
        for(let l=0;l<3;l++)data[k+l]=Math.min(255,data[k+l]+((rgb>>(16-l*8))&255)*Math.max(0,1-d2/64)/(1+d2*.12))
      }
    }
    const points=new T.BufferGeometry(),vertices=[],colors=[]
    for(const [i,[x,z,rgb]] of crystals.entries()){
      const color=new T.Color(rgb)
      for(let j=0;j<4;j++){
        const a=i*13.76+j*2.39
        vertices.push(x+.66*Math.cos(a),1.4+j*.48,z+.66*Math.sin(a))
        colors.push(color.r,color.g,color.b)
      }
    }
    points.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    points.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const sparks=new T.Points(points,new T.ShaderMaterial({
      vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{clock},
      vertexShader:`uniform float clock;varying vec3 tint;
        void main(){
          float t=clock*.53+position.x*11.+position.z*7.7;
          vec3 p=position+vec3(.21*sin(t),.4*sin(t*1.3),.19*cos(t));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          float f=pow(.5+.5*cos(t*4.1),5.);
          tint=(color+.25)*f;gl_PointSize=1.+f*2.;
        }`,
      fragmentShader:'varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}'
    }))
    cavern.add(sparks)
    const halo=new T.DataTexture(data,size,size)
    halo.magFilter=halo.minFilter=T.LinearFilter;halo.needsUpdate=true
    material.customProgramCacheKey=()=>'skebob-geode-1'
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{torch,clock,rockMap:{value:StoneLight.mineral(T)},crystalMap:{value:halo},caveOrigin:{value:origin}})
      s.vertexShader='varying vec3 grotto;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n grotto=position;')
      s.fragmentShader=`varying vec3 grotto;
        uniform sampler2D rockMap,crystalMap;
        uniform vec3 torch,caveOrigin;
        uniform float clock;
      `+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 p=grotto;
        vec4 light=texture2D(crystalMap,(p.xz+48.)/97.);
        vec3 N=normalize(cross(dFdx(p),dFdy(p))+vec3(.000001));
        vec2 uv=abs(N.y)>.62?p.xz:vec2(dot(p.xz,vec2(.88,.7)),p.y*1.5);
        vec4 stone=texture2D(rockMap,uv*.29);
        vec4 grit=texture2D(rockMap,uv*.85+.03*stone.gb);
        float strata=sin((p.y+.13*stone.r)*24.+p.x*1.68+p.z*1.24);
        float wet=smoothstep(.35,.8,stone.a+.32*grit.r);
        float grain=clamp(.24+stone.r*.91+grit.r*.72+.095*strata,.25,1.56);
        vec3 lamp= torch-caveOrigin-p;
        float range=dot(lamp,lamp);
        float lit=1./(1.+range*.058);
        float occlusion=.37+.63*light.a;
        vec3 ore=light.rgb*(.85+.11*sin(p.z*1.8+p.x+.8*clock));
        vec3 albedo=diffuseColor.rgb;
        float jewel=smoothstep(.46,.79,max(max(albedo.b,albedo.g),albedo.r));
        vec3 V=normalize(vViewPosition*mat3(viewMatrix));
        vec3 rough=normalize(N+vec3(stone.g-.5,0.,stone.b-.5)*.48);
        float spec=pow(max(0.,dot(rough,normalize(V+normalize(lamp)))),19.);
        vec3 stoneLit=(albedo*(vec3(.13,.21,.36)+1.2*lit+2.55*ore)+.41*outgoingLight)*grain*occlusion;
        float crack=1.-smoothstep(.0,.046,abs(stone.r+.24*grit.r-.42));
        stoneLit+=ore*(.053+crack*.133)*wet+spec*wet*lit*vec3(.43,.58,.65);
        float amber=1.-smoothstep(1.,8.,length(p.xz-vec2(-18.,17.)));
        float azure=1.-smoothstep(1.,7.,length(p.xz-vec2(19.,13.)));
        float throne=1.-smoothstep(3.,11.,length(p.xz-vec2(0.,-35.)));
        float ripple=.5+.5*sin(p.z*8.+sin(p.x*4.+clock*1.8)+clock+stone.r*4.);
        stoneLit+=grain*(amber*vec3(.22,.072,.005)+azure*vec3(.005,.108,.188)*(.44+.59*ripple)
                         +throne*vec3(.122,.015,.11));
        float facet=pow(max(0.,dot(V,N)),6.);
        outgoingLight=mix(stoneLit,albedo*(.86+.44*grain+facet)+ore*.21,jewel);
        #include <opaque_fragment>`)
      if(typeof KordaPro!=='undefined')KordaPro.coating(s,'wet*(.21+.53*azure)*smoothstep(.59,.96,N.y)')
    }
  }
  function iceWave(T,stage){
    const wave=new T.Mesh(new T.RingGeometry(.9,1,80),new T.MeshBasicMaterial({
      color:0x9cebff,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide
    }))
    wave.rotation.x=-Math.PI*.5;stage.add(wave)
    let r=0,passed=false
    function cancel(){wave.visible=false;r=0}
    cancel()
    function cast(p){
      wave.position.copy(p);wave.position.y+=.13
      wave.visible=true;passed=false;r=.47;wave.scale.setScalar(r)
    }
    function advance(dt,hero,canEvade,clear,hurt){
      if(!wave.visible)return
      const d=Math.hypot(hero.x-wave.position.x,hero.z-wave.position.z),old=r
      r+=dt*6.8;wave.scale.setScalar(r)
      wave.material.opacity=Math.min(.87,Math.max(0,(10.5-r)*.48))
      if(!passed&&d<=r+.22&&d>=old*.9-.32){
        passed=true
        if(!canEvade()&&clear(wave.position,hero)===1)hurt()
      }
      if(r>=10.5)cancel()
    }
    return {cast,cancel,advance,get active(){return wave.visible}}
  }
  return {shelf,finish,iceWave}
})()
