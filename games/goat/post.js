import * as T from 'three'
export function makeFilter(r){
 const rt=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(1,1)})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const mat=new T.ShaderMaterial({
 uniforms:{ortho:{value:false},img:{value:rt.texture},depth:{value:rt.depthTexture},px:{value:new T.Vector2()}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform vec2 px;uniform bool ortho;
 uniform sampler2D img,depth;
 float z(vec2 d){float vDepth=texture2D(depth,v+px*d).r;return ortho?vDepth*160.:1./(1.000375-vDepth);}
 void main(){
 vec3 col=texture2D(img,v).rgb;
 float a=z(vec2(0.)),l=z(vec2(-1,0)),r=z(vec2(1,0)),u=z(vec2(0,1)),b=z(vec2(0,-1));
 float edge=max(max(l,r),max(u,b))/a;
 float line=smoothstep(1.065,1.22,edge)*(1.-smoothstep(180.,420.,a));
 if(ortho)line=smoothstep(.22,.85,max(max(l,r),max(u,b))-a)*.79;
 vec2 p=mod(floor(v/px),2.);
 float d=(2.*abs(p.x-p.y)+p.y-1.5)/4.;
 col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.12);
 col=mix(col,vec3(.018,.012,.044),line*.74);
 col=pow(max(col,vec3(0)),vec3(.4545));
 col=floor(col*18.+.5+d*.42)/18.;
 gl_FragColor=vec4(col,1.);
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return (world,mode,camera)=>{
 mat.uniforms.ortho.value=!!camera.isOrthographicCamera
 if(!mode){r.render(world,camera);return}
 const scale=Math.max(1,Math.round(Math.min(innerHeight/(mode===1?252:184),innerWidth/(mode===1?160:120))))
 const w=Math.round(innerWidth/scale),h=Math.round(innerHeight/scale)
 rt.setSize(w,h);mat.uniforms.px.value.set(1/w,1/h)
 r.setRenderTarget(rt);r.render(world,camera);r.setRenderTarget(null);r.render(scene,cam)
 }
}
