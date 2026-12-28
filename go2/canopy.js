// Relief paint on the original closed crowns. No billboards or alpha cards.
// RG store folded leaves and fine spruce sprays, B is bark, A is mottling.
const Canopy=(()=>{
  let sheet
  const painted=new WeakSet()
  function atlas(T){
    if(sheet)return sheet
    const n=512, pixels=new Uint8Array(4*n*n)
    let seed=341
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const write=(x,y,k,col)=>{pixels[4*((x&511)+n*(y&511))+k]=Math.min(255,Math.max(0,col))}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x*2*Math.PI/n,v=y*2*Math.PI/n
      const grain=u+.024*Math.sin(3*v+u*5)+.013*Math.sin(7*v-4*u)
      const j=4*(x+y*n)
      pixels[j]=82+random()*34
      pixels[j+1]=65+random()*42
      pixels[j+2]=122+25*Math.sin(grain*17)+25*Math.sin(grain*47+Math.sin(v*4))+32*Math.sin(grain*76)+random()*27
      pixels[j+3]=124+36*Math.sin(3*u+Math.sin(v*4))+34*Math.cos(4*v-u)+26*Math.cos(9*u+3*v)
    }
    function line(x,y,dx,dy,w,ink){
      const size=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))
      for(let j=0;j<=size;j++){
        const f=j/size,u=x+f*dx,v=y+f*dy
        write(u,v,1,ink);if(w>1)write(u+1,v,1,ink-21)
      }
    }
    for(let j=0;j<390;j++){
      const x=random()*n,y=random()*n,a=random()*6.28,u=Math.sin(a),v=Math.cos(a)
      const l=25+random()*34,tone=91+random()*71
      line(x,y,u*l,v*l,2,70)
      for(let k=0;k<16;k++)for(const d of [-1,1]){
        const t=k/16,w=(.7+random()*.42)*(1.-.52*t)
        const p=x+l*t*u,q=y+l*t*v
        line(p,q,(u*13+d*v*12)*w,(v*13-d*u*12)*w,2,tone+50*t+random()*42)
      }
    }
    for(let j=0;j<3600;j++){
      const x=random()*n,y=random()*n,a=random()*6.28,u=Math.sin(a),v=Math.cos(a)
      const l=9+random()*15,c=92+random()*76
      for(let h=0;h<l;h++){
        const r=.26*l*(1.-Math.abs(2*h/l-1)**1.44)
        for(let b=-r;b<=r;b+=.78){
          const p=x+h*u+b*v,q=y+h*v-b*u
          write(p+1,q+2,0,c*.49)
          write(p,q,0,Math.abs(b)<.76?c+69:c+39*h/l+(b>0?19:-22))
        }
      }
    }
    sheet=new T.DataTexture(pixels,n,n)
    sheet.wrapS=sheet.wrapT=T.RepeatWrapping
    sheet.generateMipmaps=true
    sheet.minFilter=T.LinearMipmapLinearFilter;sheet.magFilter=T.NearestFilter
    sheet.needsUpdate=true
    return sheet
  }
  function coat(T,m,kind){
    if(painted.has(m))return m
    painted.add(m)
    const prev=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-crown-'+kind
    m.onBeforeCompile=function(shader,renderer){
      prev.call(this,shader,renderer)
      shader.uniforms.leafPrint={value:atlas(T)}
      shader.vertexShader='varying vec3 crownPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        crownPoint=position;
      `)
      shader.fragmentShader='varying vec3 crownPoint;uniform sampler2D leafPrint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        {
          vec3 p=crownPoint,c=diffuseColor.rgb;
          // Project in rest space. Wind moves the pigment with its branch.
          vec4 top=texture2D(leafPrint,(p.xz+vec2(.18,.37)*p.y)*.243);
          vec4 side=texture2D(leafPrint,(p.xy+vec2(.61,-.41)*p.z)*.339);
          float bark=texture2D(leafPrint,vec2(p.x*.62+p.z*.41,p.y*.31)).b-.53;
          float wood=1.-smoothstep(.004,.038,c.g-c.r*.72);
          float amber=smoothstep(.15,.43,c.r)*smoothstep(.026,.11,c.g-c.b);
          wood*=1.-amber;
          float relief=.72*top.${kind==='pine'?'g':'r'}+.38*side.${kind==='pine'?'g':'r'}-.58;
          float glint=smoothstep(.1,.29,relief);
          vec3 leaf=c*(1.+relief*vec3(1.34,1.19,.94)+.41*(top.a-.5));
          leaf+=glint*vec3(.039,.042,.009);
          float snow=smoothstep(.34,.72,min(c.r,c.b));
          diffuseColor.rgb=max(vec3(.0),mix(mix(leaf,c*(1.+bark*1.03),wood),c,snow));
        }
      `)
    }
    return m
  }
  return {atlas,coat}
})()
