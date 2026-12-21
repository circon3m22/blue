import * as T from 'three'
import {roads,homes,sailor,shop,ruins} from './village-plan.js'
// One transparent decal projected onto the actual elevation field. Local
// metres map to a 256 m square; mipmaps keep paving stable during flight.
export function paving(){
 if(typeof document==='undefined')return null
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const c=canvas.getContext('2d')
 c.scale(8,8);c.translate(128,144);c.lineJoin=c.lineCap='round'
 const paths=roads.slice()
 for(const [x,z,,,n,a] of [...homes,sailor,shop,...ruins]){
  const y=[-10,-31,-55,-80,-92].find(y=>y>z+3&&y<z+15)
  if(y!==undefined)paths.push([2.35,[x,z],[x+Math.sin(a)*5,y]])
 }
 paths.push([14,[-9,-48],[7,-48]],[11,[-6,-82],[6,-82]],[4.4,[0,-11],[0,-4]])
 for(const [extra,color] of [[.72,'#82725e'],[.56,'#e0cba6'],[0,'#bcab91']]){
  c.strokeStyle=color
  for(const [w,...p] of paths){
   c.lineWidth=w+extra;c.beginPath();c.moveTo(...p[0])
   for(let i=1;i<p.length-1;i++)c.quadraticCurveTo(...p[i],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2)
   c.lineTo(...p.at(-1));c.stroke()
  }
 }
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
export const townShader=`
 vec2 rel=landPos.xz-vec2(2110.,1660.);
 vec2 q=vec2(2.*rel.x-rel.y,rel.x+2.*rel.y)*.4472135955;
 if(abs(q.x)<116.&&q.y>-144.&&q.y<78.){
  float edge=(1.-smoothstep(81.,116.,abs(q.x)))*smoothstep(-126.,-106.,q.y)*(1.-smoothstep(47.,78.,q.y));
  float cove=exp(-pow(abs(q.x+40.)/16.,2.));
  float d=q.y-.9*sin(q.x*.18)-2.5*cos(q.x*.09)-1.2*sin(q.x*.43)-4.*cove-5.*smoothstep(46.,71.,abs(q.x));
  vec3 soil=mix(vec3(.24,.27,.11),vec3(.55,.427,.25),.57+grain(q*.09)*.73);
  soil=mix(soil,vec3(.143,.205,.075),smoothstep(.0,.52,grain(q*.065)+.17*grain(q*.16)+.12)*.84);
  soil*=.96+.12*grain(q*.63)+textureGain;
  soil=mix(soil,vec3(.36,.31,.25),smoothstep(-11.,-2.,d+grain(q*.5)*3.));
  soil=mix(soil,vec3(.91,.776,.53)*(1.+textureGain),smoothstep(.18,.61,cove)*smoothstep(-15.,-9.,d));
  vec4 path=texture2D(quay,vec2(q.x+128.,112.-q.y)/256.);
  // The actual olive soil of Rakushki takes the same painter. Quay,
  // cobblestone alpha edges, mud and the wet cove still use their source.
  if(path.a<.022&&d<-14.&&landPos.y>.62&&soil.g>soil.r+.007&&soil.g>soil.b+.032){
   float grassy=smoothstep(.007,.088,soil.g-soil.r)*smoothstep(.032,.16,soil.g-soil.b);
   float dry=(1.-smoothstep(-26.,-14.,d))*smoothstep(.62,1.32,landPos.y);
   soil=worldGrassInk(soil,soil*vec3(1.10,.96,.85),landPos.xz,px,grassDX,grassDY,grassy*dry);
  }
  vec2 blocks=q*vec2(2.4,3.8);
  blocks.x+=.5*mod(floor(blocks.y),2.);
  vec2 mortar=abs(fract(blocks)-.5);
  float mask=1.-smoothstep(.09,.54,px);
  float variation=1.+mask*(.22*(grit(floor(blocks))-.5)-.28*smoothstep(.413,.49,max(mortar.x,mortar.y)));
  soil=mix(soil,path.rgb*(variation+textureGain*.54),path.a);
  if(landPos.y<.46){
   vec2 drift=q+vec2(.24,-.58)*coastClock;
   vec4 ripples=facets(drift*.39,coastClock*.32);
   float swell=grain(drift*vec2(.34,1.3)+ripples.xy);
   float breaker=.54*sin(q.x*.54+coastClock*1.3)+.54*ripples.x;
   float wet=1.-smoothstep(.02,.23,landPos.y-.1*breaker);
   vec3 water=mix(vec3(.036,.44,.41),vec3(.006,.137,.215),smoothstep(1.,28.,d+3.*ripples.y));
   water+=.036*swell+.042*pow(max(0.,swell*2.),3.)+.018*grain(drift*.3);
   water=mix(water,vec3(.87,.94,.87),.8*(1.-smoothstep(.15,1.92,abs(d+breaker*1.76)))*(.47+ripples.z));
   soil=mix(soil,water,wet);
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,soil,edge*(1.-smoothstep(25.,64.,d)));
 }
`
