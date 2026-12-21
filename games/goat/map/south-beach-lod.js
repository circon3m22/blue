import * as T from 'three'

const size=64,high=88,variants=3
const palettes=[
 [[85,48,36],[126,74,47],[169,101,57],[21,66,50],[34,110,66],[64,137,65],[110,160,63]],
 [[76,48,40],[122,77,52],[153,93,61],[19,70,53],[37,117,75],[66,143,69],[124,169,69]],
 [[87,55,40],[130,83,54],[174,108,63],[23,74,45],[45,119,63],[80,151,66],[124,162,63]],
]
let atlas
// One small hand-shaped atlas. Layered folds in the crown survive mips as
// readable silhouettes without distant rows of full frond geometry.
export function beachPalmAtlas(){
 if(atlas)return atlas
 const width=size*variants,pixels=new Uint8Array(width*high*4)
 const dot=(variant,x,y,tone)=>{
  if(x<0||x>=size||y<0||y>=high)return
  const i=4*(y*width+variant*size+x)
  pixels.set(palettes[variant][tone],i);pixels[i+3]=255
 }
 function blob(v,x,y,rx,ry,c){
  for(let j=Math.floor(y-ry);j<=y+ry;j++)for(let i=Math.floor(x-rx);i<=x+rx;i++){
   if(((i-x)/rx)**2+((j-y)/ry)**2<=1)dot(v,i,j,c)
  }
 }
 for(let v=0;v<variants;v++){
  const lean=[7,-8,3][v],cx=31+lean,cy=[66,64,69][v]
  for(let y=2;y<cy;y++){
   const t=y/cy,x=30+lean*t*t,r=3.1-1.6*t
   blob(v,x,y,r,1.3,1)
   blob(v,x-r*.64,y,1,1.08,y%6<2?0:1)
   blob(v,x+r*.55,y,.86,1.12,y%7<2?1:2)
  }
  const leaves=[[-28,49,5],[-25,56,4],[-20,65,5],[-13,78,6],[-5,83,6],[9,82,6],
    [19,74,5],[26,68,6],[29,56,4],[22,49,4],[12,51,3],[-13,52,3]]
  for(const [dx,dy,color] of leaves){
   const endX=32+dx+lean*.28,endY=dy+v-1
   let lastX=cx,lastY=cy
   for(let j=1;j<=44;j++){
    const t=j/44,a=cx+(endX-cx)*t,b=cy+(endY-cy)*t+Math.sin(Math.PI*t)*8.5
    const wide=(.7+3.45*Math.sin(Math.PI*t)**.68)*(j%6<2?.65:1),lower=color>3?color-1:color
    blob(v,a,b,Math.max(.7,wide*.61),Math.max(.64,wide),lower)
    if(j%6>=2)blob(v,a,b+wide*.31,Math.max(.49,wide*.50),Math.max(.52,wide*.6),color)
    if(Math.hypot(a-lastX,b-lastY)>1)blob(v,(a+lastX)/2,(b+lastY)/2,.65,.65,lower)
    lastX=a;lastY=b
   }
  }
  blob(v,cx,cy-3,3.8,3.5,0)
  blob(v,cx,cy+.6,4.0,2.2,4)
 }
 atlas=new T.DataTexture(pixels,width,high,T.RGBAFormat,T.UnsignedByteType)
 atlas.colorSpace=T.SRGBColorSpace;atlas.magFilter=T.NearestFilter
 atlas.minFilter=T.LinearMipmapLinearFilter;atlas.generateMipmaps=true;atlas.needsUpdate=true
 return atlas
}

// Keep the full face, low-poly crown and two-triangle card rooted at
// the same instance position. In each narrow overlap a complementary,
// screen-stable cut makes solid pixels trade places instead of popping.
export const PALM_RANGE={nearFrom:45,nearTo:55,cardFrom:156,cardTo:175,endFrom:808,endTo:900}
export const PALM_NEAR=1,PALM_CROWN=2,PALM_CARD=4
export function beachPalmMask(distance){
 const {nearFrom,nearTo,cardFrom,cardTo,endTo}=PALM_RANGE
 if(distance<nearFrom)return PALM_NEAR
 if(distance<nearTo)return PALM_NEAR|PALM_CROWN
 if(distance<cardFrom)return PALM_CROWN
 if(distance<cardTo)return PALM_CROWN|PALM_CARD
 return distance<endTo?PALM_CARD:0
}
const {nearFrom,nearTo,cardFrom,cardTo,endFrom,endTo}=PALM_RANGE
const palmDither=`
 varying float palmDistance;
 float palmSample() {
   return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715))));
 }
 float palmNear(){return 1.-smoothstep(${nearFrom}., ${nearTo}., palmDistance);}
 float palmCrown(){return 1.-smoothstep(${cardFrom}., ${cardTo}., palmDistance);}
 float palmLast(){return 1.-smoothstep(${endFrom}., ${endTo}., palmDistance);}
`
// Do not change the ordinary flight's materials apart from a disabled
// branch. Wrap the prototype breeze before compilation so nearby fronds
// keep all the original gust, contact sway, light and shadow settings.
export function beachPalmSurface(base,local,near){
 const material=base.clone(),wind=base.onBeforeCompile
 material.customProgramCacheKey=()=>near?'south-palm-near-v1':'south-palm-crown-v1'
 material.onBeforeCompile=(shader,renderer)=>{
  wind.call(material,shader,renderer)
  shader.uniforms.localPalmLod=local
  shader.vertexShader='varying float palmDistance;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>',`#include <begin_vertex>
   palmDistance=distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz,cameraPosition);
  `)
  const discard=near?'palmSample()>=palmNear()':'palmSample()<palmNear()||palmSample()>=palmCrown()'
  shader.fragmentShader='uniform bool localPalmLod;\n'+palmDither+shader.fragmentShader.replace(
   '#include <alphatest_fragment>',`#include <alphatest_fragment>
   if(localPalmLod && (${discard}))discard;
  `)
 }
 return material
}
let geo,material
export function beachPalmSprites(matrices){
 if(!geo){
  geo=new T.PlaneGeometry(1,1);geo.computeBoundingSphere();geo.boundingSphere.radius=8.05
  material=new T.ShaderMaterial({
   uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{atlas:{value:beachPalmAtlas()}}]),
   vertexShader:`
     #include <fog_pars_vertex>
     varying vec2 card;
     varying float palmDistance;
     void main(){
       vec4 base=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
       palmDistance=distance(base.xyz,cameraPosition);
       float scale=length(instanceMatrix[0].xyz);
       float v=floor(fract(sin(dot(base.xz,vec2(.153,.278)))*114.27)*3.);
       card=vec2((v+mix(.015625,.984375,uv.x))/3.,uv.y);
       vec3 horizontal=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
       vec3 p=base.xyz+scale*(horizontal*position.x*5.96+vec3(0.,(position.y+.5)*7.08,0.));
       vec4 mvPosition=viewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*mvPosition;
       #include <fog_vertex>
     }`,
   fragmentShader:`
     #include <fog_pars_fragment>
     uniform sampler2D atlas;
     varying vec2 card;
     ${palmDither}
     void main(){
       float sampleValue=palmSample();
       if(sampleValue<palmCrown()||sampleValue>=palmLast())discard;
       vec4 ink=texture2D(atlas,card);
       if(ink.a<.37)discard;
       gl_FragColor=vec4(ink.rgb*vec3(1.05,.95,.89),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       #include <fog_fragment>
     }`,
   fog:true,side:T.DoubleSide,
  })
 }
 const mesh=new T.InstancedMesh(geo,material,matrices.length)
 mesh.name='south-beach-palm-sprites';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 matrices.forEach((v,i)=>mesh.setMatrixAt(i,v));mesh.computeBoundingSphere()
 mesh.count=0;mesh.visible=false
 return mesh
}
