import * as T from 'three'

// RG stores the slope of a periodic short-wave spectrum. B is the
// distance between neighbouring bubble walls, A breaks up the foam.
// All four channels use the same mip chain so subpixel waves average out.
let atlas
export function waterDetail(){
 if(atlas)return atlas
 const n=256,bytes=new Uint8Array(n*n*4)
 const {sin,cos,hypot,floor,PI,min,max,sqrt}=Math
 let state=872946
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const gx=new Float32Array(n*n),gz=gx.slice(),cloud=gx.slice()
 // Integer wave vectors tile exactly. Use trig addition to generate
 // each band from two 1D tables instead of per-texel trigonometry.
 for(let i=0;i<56;i++){
   const k=2**(1+i/11),angle=random()*PI,phase=random()*PI*2
   const x=Math.round(cos(angle)*k),y=Math.round(sin(angle)*k*1.14)
   const amp=(.54+random()*.46)/hypot(x,y)
   const s=new Float32Array(n),c=s.slice()
   for(let j=0;j<n;j++){
     const a=j*2*PI*x/n+phase
     s[j]=sin(a);c[j]=cos(a)
   }
   for(let j=0;j<n;j++){
     const a=j*2*PI*y/n,S=sin(a),C=cos(a)
     for(let l=0;l<n;l++){
       const p=j*n+l,w=(s[l]*C+c[l]*S)*amp
       gx[p]+=w*x;gz[p]+=w*y
       cloud[p]+=(c[l]*C-s[l]*S)*amp
     }
   }
 }
 const cells=Array.from({length:256},()=>[.1+.8*random(),.1+.8*random()])
 const byte=a=>min(255,max(0,Math.round(a)))
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const p=j*n+i
   const u=i/16+.21*sin(j*PI/32)+.11*cloud[p],v=j/16+.23*cos(i*PI/64)+.09*cloud[p]
   const X=floor(u),Y=floor(v)
   let a=10,b=10
   for(let z=Y-1;z<=Y+1;z++)for(let x=X-1;x<=X+1;x++){
     const cell=cells[(x&15)+(z&15)*16]
     const d=(x+cell[0]-u)**2+(z+cell[1]-v)**2
     if(d<a){b=a;a=d}else if(d<b)b=d
   }
   bytes[p*4]=byte(128+gx[p]*14)
   bytes[p*4+1]=byte(128+gz[p]*14)
   bytes[p*4+2]=byte(255*(sqrt(b)-sqrt(a)))
   bytes[p*4+3]=byte(128+cloud[p]*57)
 }
 atlas=new T.DataTexture(bytes,n,n)
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping
 atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter
 atlas.generateMipmaps=true;atlas.needsUpdate=true
 return atlas
}

export const waterGLSL=`
 uniform sampler2D waterDetail;
 // The two scales travel on different wind headings and at different
 // phase speeds. A constant view vector is essential for the top camera.
 vec3 waterView(vec3 wp){
   return isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-wp);
 }
 vec4 facets(vec2 st,float t){
   vec4 a=texture2D(waterDetail,st*vec2(.073,.112)+t*vec2(.017,.039));
   vec4 b=texture2D(waterDetail,mat2(.169,.146,-.146,.169)*st+t*vec2(.047,-.044));
   return vec4(a.rg-.5+mat2(.55,-.48,.48,.55)*(b.rg-.5),a.a,b.a);
 }
 // Sparse four-point highlights, anchored to whole world cells.
 // Only their length changes, so travelling past them never reseeds them.
 float sparkle(vec2 p,float t){
   vec2 cell=floor(p*.57);
   vec3 pick=texture2D(waterDetail,(cell+.5)/256.).rga;
   vec2 offset=abs(fract(p*.57)-.25-.5*pick.rg);
   float phase=sin(dot(cell,vec2(4.37,7.19))+t*(1.9+pick.b));
   float flash=smoothstep(.86,1.,phase);
   float extent=max(offset.x,offset.y);
   float width=min(offset.x,offset.y);
   float star=(1.-smoothstep(.007,.016,width))*(1.-smoothstep(.0,.105*flash+.001,extent));
   return star*flash;
 }
 float sunPath(vec3 direction,vec3 sun,float power){
   float spread=1.-clamp(dot(direction,sun),0.,1.);
   return exp2(-spread*power);
 }
`
