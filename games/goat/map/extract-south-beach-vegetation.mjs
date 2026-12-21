import {readFileSync,writeFileSync} from 'node:fs'

const here=new URL('.',import.meta.url),file=(f)=>new URL(f,here)
const main=readFileSync(file('../main.js'),'utf8'),bay=readFileSync(file('../bay.js'),'utf8'),shrubs=readFileSync(file('../shrubs.js'),'utf8')
function between(s,beg,end){
 const a=s.indexOf(beg)
 const b=s.indexOf(end,a+beg.length)
 if(a<0||b<0)throw new Error('vegetation source boundary changed: '+beg)
 return s.slice(a,b).trimEnd()
}
const palm=between(main,'function palm(x,z,h){','\nfor(const [x,z] of [[-8.75')
const leaves=between(shrubs,'function foliage(kind,rand){','\nexport function shrubs')
const groundDetail=between(main,' if(i%11===0){\n   const r=.21+rnd()*.63','\n}\nfor(let i=0;i<230')
const gardenRosette=between(bay,' function rosette(x,z,s){','\n for(let i=0;i<530')
const gardenTriangle=between(bay,' function tri(a,b,c,tint){','\n function rosette')
const gardenBloom=between(bay,'   const c=pick([0xff4250,0xff658b,0xff9b14,0xffefe0])','\n }\n const geo=new T.BufferGeometry()')
const source=`// Generated from unchanged /goat sources by extract-south-beach-vegetation.mjs.
 // Only scope adapters around the original builders differ; renderer and
 // placement remain map responsibilities.
import * as T from 'three'
import {lighting} from '../lighting.js'
const {sin,cos,PI,abs,min,max}=Math,tau=PI*2
const coconuts=new T.SphereGeometry(1,18,14)

export function drawSourcePalm({world,group,tube,mesh,rnd},h){
 const height=()=>0,obstacles=[],pick=a=>a[Math.floor(rnd()*a.length)]
 const ball=(p,c,...a)=>mesh(p,coconuts,c,...a)
${palm}
 return palm(0,0,h)
}

${leaves.replace('function foliage','export function drawSourceShrub')}

export function drawSourceDetail(kind,{world,blob,box,mesh,rnd}){
 const x=0,y=0,z=0,height=()=>0
 const i=kind==='groundcover'?0:kind==='flowers'?4:1
 const pick=a=>a[Math.floor(rnd()*a.length)]
 if(kind!=='grass'&&kind!=='bloom'){
${groundDetail}
  return
 }
 const rand=rnd,leaves=[],colors=[]
${gardenTriangle}
${gardenRosette}
 if(kind==='bloom'){
  const s=.62
${gardenBloom}
  return
 }
 rosette(0,0,1)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 // The tiny rosette of the source garden is rigid, like its original.
 const g=mesh(world,geo,0xffffff,0,0,0)
 return g
}

// Same frame colour, gusts and depth shader as /goat. The desktop map uses
// instanced models; give the native shader the instance's world location.
// The old game's non-instanced lighting.js and mini-island bundle stay unchanged.
export function sourceVegetation(){
 const source=lighting(),impact={value:new T.Vector4(0,0,-1e6,0)}
 const material=source.apply(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true)
 function adapt(m,colored){
  const before=m.onBeforeCompile
  m.customProgramCacheKey=()=>colored?'south-source-vegetation':'south-source-vegetation-depth'
  m.onBeforeCompile=(shader,renderer)=>{
   before.call(m,shader,renderer)
   shader.uniforms.beachFrondImpact=impact
   shader.vertexShader='uniform vec4 beachFrondImpact;\\n'+shader.vertexShader.replace(
    'float phase=seconds*1.53+position.x*.82+position.z*.53;',
    \`vec3 coastVegetationPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      float phase=seconds*1.53+coastVegetationPoint.x*.82+coastVegetationPoint.z*.53;\`)
   // The extra localized response uses the exact original flex weights.
   // Bark and anchors have zero flex; the crown and shadow sway together.
   shader.vertexShader=shader.vertexShader.replace(
    'transformed+=vec3(.132,.093,.055)*gust*flex;',
    \`transformed+=vec3(.132,.093,.055)*gust*flex;
      float hitAge=seconds-beachFrondImpact.z;
      if(flex>.001&&beachFrondImpact.w>0.&&hitAge>=0.&&hitAge<.84){
        vec2 delta=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz-beachFrondImpact.xy;
        float range=length(delta);
        float strength=(1.-clamp(range/4.5,0.,1.))*exp(-hitAge*4.2)*sin(hitAge*24.)*min(.24,beachFrondImpact.w*.016);
        transformed+=vec3(delta.x,0.,delta.y)/max(.2,range)*(strength*flex);
      }\`)
   if(colored)shader.vertexShader=shader.vertexShader.replace(
    'islandPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
    'islandPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
  }
 }
 adapt(material,true);adapt(source.depth,false)
 return {...source,material,impact}
}
`
if(process.argv.includes('--check')){
 if(source!==readFileSync(file('south-beach-vegetation.js'),'utf8')){
  throw new Error('Regenerate south-beach-vegetation.js from the real GOAT prototype')
 }
}else writeFileSync(file('south-beach-vegetation.js'),source)
