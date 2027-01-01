// A semantic water matte made only of native visible water geometry. No colour
// heuristic (blue roofs/stone and cyan crystals are not water). Reuse original
// vertex displacement and test against the actual opaque scene depth.
;(function(global){
  'use strict';
  const marked=new Map(),holes=new WeakMap();
  function mark(mesh,kind,hole){marked.set(mesh,kind);if(hole)holes.set(mesh,hole);return mesh}
  const tests={
    ocean:{head:'varying vec3 sea; varying vec2 floorMask; uniform sampler2D quayFace;',body:`
      float gap=sea.y-floorMask.x;if(gap<.003||floorMask.y<.003)discard;
      vec2 rel=sea.xz-vec2(1423.33333,2262.66667);vec2 port=vec2(2.*rel.x-rel.y,rel.x+2.*rel.y)*.4472135955;
      if(abs(port.x)<96.&&port.y<19.){float faceZ=texture2D(quayFace,vec2((port.x+96.)/192.,.5)).r*25.5-9.;if(faceZ>-8.96&&port.y-faceZ<-.13)discard;}`},
    shore:{head:'varying vec3 wp; varying float bed,margin;',body:'if(wp.y-bed<.001||margin>=85.||cameraPosition.y>610.)discard;'},
    swamp:{head:'varying float swampD;',body:'if(swampD<.004)discard;'},
    river:{head:'',body:''},surface:{head:'',body:''}
  };
  const shader=`
    uniform bool waterInkEnabled;
    uniform highp sampler2D waterInk;
    float go2WaterDepth(vec2 uv){
      if(!waterInkEnabled)return 0.;
      vec4 mask=texture2D(waterInk,uv);
      return mask.r>.5?dot(mask.gb,vec2(255.*256.,255.))/512.:0.;
    }
    float go2WaterAt(vec2 uv){return waterInkEnabled?texture2D(waterInk,clamp(uv,vec2(0.),vec2(1.))).r:0.;}
  `;
  function visible(mesh,world,camera,frustum,horizonVisible){
    if(!mesh.layers.test(camera.layers)||!mesh.geometry||(!mesh.visible))return false;
    // Thousands of scene children can contain a water patch. Do not scan
    // their sibling lists for a patch already outside this camera's frustum.
    if(mesh.frustumCulled&&!frustum.intersectsObject(mesh))return false;
    const hole=holes.get(mesh);
    if(hole&&!horizonVisible(mesh,hole))return false;
    for(let o=mesh;o!==world;o=o.parent){if(!o||!o.visible||!o.parent||!o.parent.children.includes(o))return false}
    return true;
  }
  function create(T){
    let target,scene,failed=false,matrices=new T.Matrix4(),frustum=new T.Frustum();
    const fromClip=new T.Matrix4(),corners=Array.from({length:8},()=>new T.Vector3());
    // The offshore mesh is an annulus outside the surveyed rectangle. Intersect
    // the actual camera frustum with its vertical wave slab. If every vertex
    // of that convex slice is strictly inside the land hole (or the slice is
    // empty), no offshore triangle can touch this view. A single sphere or
    // four giant strip AABBs produce false positives for pitched island views.
    function horizonVisible(mesh,hole){
      fromClip.multiplyMatrices(matrices,mesh.matrixWorld).invert();
      const a=hole.min,b=hole.max,epsilon=.05;
      const outside=(x,z)=>!(x>a.x+epsilon&&x<b.x-epsilon&&z>a.z+epsilon&&z<b.z-epsilon);
      for(let i=0;i<8;i++){
        const p=corners[i].set(i&1?1:-1,i&2?1:-1,i&4?1:-1).applyMatrix4(fromClip);
        if(!Number.isFinite(p.x+p.y+p.z))return true;
        if(p.y>=a.y&&p.y<=b.y&&outside(p.x,p.z))return true;
      }
      for(let i=0;i<8;i++)for(let axis=1;axis<=4;axis*=2){
        if(i&axis)continue;
        const p=corners[i],q=corners[i|axis];
        for(let side=0;side<2;side++){
          const y=side?a.y:b.y;if((p.y<y)===(q.y<y))continue;
          const f=(y-p.y)/(q.y-p.y);
          if(outside(p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f))return true;
        }
      }
      return false;
    }
    let wrappers=new Map(),materials=new Map();
    const uniforms={waterInkEnabled:{value:false},waterInk:{value:null}},shared={opaqueDepth:{value:null},inkSize:{value:new T.Vector2()},inkNearFar:{value:new T.Vector2()},inkOrtho:{value:false}};
    function material(original,kind){
      if(!original?.isShaderMaterial||typeof original.vertexShader!=="string")return null;
      if(!materials.has(original)){
        const spec=tests[kind];if(!spec)return null;
        // Only the water-specific wet/cut test remains in fragment stage.
        const mat=new T.ShaderMaterial({name:'GO2 semantic '+kind,vertexShader:original.vertexShader,side:original.side,
          defines:{...original.defines},uniforms:{...original.uniforms,...shared},depthWrite:false,depthTest:false,toneMapped:false,
          fragmentShader:spec.head+`\nuniform highp sampler2D opaqueDepth;
          uniform vec2 inkSize,inkNearFar;uniform bool inkOrtho;
          float metres(float d){float n=inkNearFar.x,f=inkNearFar.y;return inkOrtho?mix(n,f,d):n*f/max(.000001,f-d*(f-n));}
          void main(){${spec.body}
            vec2 uv=gl_FragCoord.xy/inkSize;
            float solid=texture2D(opaqueDepth,uv).r;
            if(metres(gl_FragCoord.z)>metres(solid)+.035)discard;
            // Keep coverage in red. Encode the displaced sheet depth
            // in spare channels (2 mm steps); zero means outside the near pass.
            float z=metres(gl_FragCoord.z);
            float code=z<127.?floor(z*512.+.5):0.;
            gl_FragColor=vec4(1.,floor(code/256.)/255.,mod(code,256.)/255.,1.);
          }`});
        materials.set(original,mat);
      }
      return materials.get(original);
    }
    function allocate(){target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});target.texture.name='GO2 semantic water matte';scene=new T.Scene()}
    function disable(){uniforms.waterInkEnabled.value=false;uniforms.waterInk.value=null;}
    function dispose(){disable();target?.dispose();target=null;scene=null;for(const m of materials.values())m.dispose();materials.clear();wrappers.clear()}
    const clearColor=new T.Color()
    function draw(renderer,world,camera,depth,w,h){
      disable();if(failed||!depth||!camera)return;
      frustum.setFromProjectionMatrix(matrices.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const active=[];
      for(const [mesh,kind] of marked){
        if(!mesh.parent){marked.delete(mesh);const proxy=wrappers.get(mesh);proxy?.removeFromParent();wrappers.delete(mesh);continue}
        if(visible(mesh,world,camera,frustum,horizonVisible))active.push([mesh,kind]);
      }
      if(!active.length)return;
      if(!target)allocate();
      // A three-quarter-size matte preserves shore pixels; bounded to 720p.
      // The pass has no lighting, no water reflection recursion, and no depth alloc.
      const ratio=Math.min(.75,1280/Math.max(1,w),720/Math.max(1,h));
      target.setSize(Math.max(1,Math.ceil(w*ratio)),Math.max(1,Math.ceil(h*ratio)));
      shared.opaqueDepth.value=depth;shared.inkSize.value.set(target.width,target.height);shared.inkNearFar.value.set(camera.near,camera.far);shared.inkOrtho.value=camera.isOrthographicCamera;
      for(const mesh of wrappers.values())mesh.visible=false;
      for(const [mesh,kind] of active){
        const mat=material(mesh.material,kind);if(!mat)continue;
        let proxy=wrappers.get(mesh);if(!proxy){proxy=new T.Mesh(mesh.geometry,mat);proxy.matrixAutoUpdate=false;proxy.frustumCulled=false;scene.add(proxy);wrappers.set(mesh,proxy)}
        proxy.geometry=mesh.geometry;proxy.material=mat;proxy.matrix.copy(mesh.matrixWorld);proxy.matrixWorldNeedsUpdate=true;proxy.layers.mask=mesh.layers.mask;proxy.visible=true;
      }
      const previous=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,clear=renderer.getClearColor(clearColor),alpha=renderer.getClearAlpha(),autoClear=renderer.autoClear;
      try{renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear(true,false,false);renderer.render(scene,camera)}
      finally{renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha);renderer.shadowMap.autoUpdate=auto;renderer.autoClear=autoClear}
      uniforms.waterInkEnabled.value=!failed;uniforms.waterInk.value=failed?null:target.texture;
    }
    return {uniforms,draw,disable,dispose,fail(){failed=true;disable()},reset(){dispose();failed=false}};
  }
  global.KordaWaterInk=Object.freeze({mark,create,shader,tests});
})(globalThis);
