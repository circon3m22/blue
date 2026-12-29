// One repeatable, mipmapped atlas for the entire forest. Red stores a relief
// of overlapping folded leaves, green stores the long ridges of the bark.
const TreeSurface=(()=>{
  let texture
  const painted=new WeakSet()
  function atlas(T){
    if(texture)return texture
    const n=512
    const pixels=globalThis.SurfaceCache?.take('trees')||paint()
    function paint(){
    const n=512,canvas=document.createElement('canvas')
    canvas.width=canvas.height=n
    const ctx=canvas.getContext('2d')
    let state=3719
    const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
    ctx.fillStyle='#777'
    ctx.fillRect(0,0,n,n)
    for(let i=0;i<2300;i++){
      const x=rand()*n,y=rand()*n,a=rand()*6.283,l=6+rand()*22,w=l*(.25+.28*rand())
      const shade=68+rand()*106
      for(const dx of x<32?[0,n]:x>n-32?[0,-n]:[0])
      for(const dy of y<32?[0,n]:y>n-32?[0,-n]:[0]){
        ctx.setTransform(1,0,0,1,x+dx,y+dy)
        ctx.rotate(a)
        for(const sign of [-1,1]){
          const c=Math.floor(shade+sign*25)
          ctx.fillStyle='rgb('+c+',0,0)'
          ctx.beginPath();ctx.moveTo(-l,0)
          ctx.quadraticCurveTo(-l*.21,w*sign,l,0);ctx.fill()
        }
      }
    }
    const pixels=ctx.getImageData(0,0,n,n).data
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=4*(y*n+x),u=x*2*Math.PI/n,v=y*2*Math.PI/n
      const grain=u+.024*Math.sin(3*v+u*5)+.013*Math.sin(7*v-4*u)
      pixels[k+1]=Math.round(125+24*Math.sin(grain*17)+25*Math.sin(grain*47+Math.sin(v*4))+32*Math.sin(grain*76)+rand()*28)
    }
    return pixels
    }
    texture=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.generateMipmaps=true
    texture.minFilter=T.LinearMipmapLinearFilter
    texture.magFilter=T.LinearFilter
    texture.anisotropy=4
    texture.needsUpdate=true
    return texture
  }
  function apply(T,m){
    if(painted.has(m))return m
    painted.add(m)
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-leaf-relief'
    m.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      shader.uniforms.treeGrain={value:atlas(T)}
      shader.vertexShader='varying vec3 twigRest;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        twigRest=position;
      `)
      shader.fragmentShader='varying vec3 twigRest;uniform sampler2D treeGrain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        {
        vec3 pigment=diffuseColor.rgb;
        float foliageMask=smoothstep(.002,.047,pigment.g-min(pigment.r,pigment.b))*
                          smoothstep(-.012,.03,pigment.g-pigment.r*.67);
        vec2 leafUV=(twigRest.xz+twigRest.y*vec2(.43,.88))*.54;
        vec2 barkUV=vec2(twigRest.x*.85+twigRest.z*.73,twigRest.y*.42);
        float leaves=texture2D(treeGrain,leafUV).r-.49;
        leaves+=.57*(texture2D(treeGrain,twigRest.zy*.31+twigRest.x*vec2(-.29,.17)).r-.49);
        float grain=texture2D(treeGrain,barkUV).g-.54;
        float snowMask=smoothstep(.39,.8,min(pigment.r,pigment.b));
        vec3 leafTint=vec3(1.)+leaves*vec3(1.07,.88,.52);
        vec3 woodTint=vec3(1.)+grain*vec3(.94,.88,.79);
        diffuseColor.rgb*=mix(mix(woodTint,leafTint,foliageMask),vec3(1.),snowMask);
        }
      `)
    }
    return m
  }
  return {apply}
})()
