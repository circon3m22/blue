import {writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {paintIsland} from '../bay.js'

// Capture the all-sand branch of the *unmodified* original painter, including
// the exact seeded pale/dark flecks, without needing a DOM in the build tool.
const makeCanvas=()=>({
 width:0,height:0,
 getContext(){
  const data=this.pixels=new Uint8Array(3*this.width*this.height)
  let rgb=[0,0,0],opacity=1,ink=''
  return {
   set fillStyle(v){
    if(ink===v)return
    ink=v;rgb=[1,3,5].map(i=>parseInt(v.slice(i,i+2),16))
    opacity=v.length===9?parseInt(v.slice(7,9),16)/255:1
   },
   fillRect:(x,y,w,h)=>{
    for(let j=y;j<Math.min(this.height,y+h);j++)for(let i=x;i<Math.min(this.width,x+w);i++){
     if(i<0||j<0)continue
     const k=3*(j*this.width+i)
     for(let c=0;c<3;c++)data[k+c]=Math.round(data[k+c]+(rgb[c]-data[k+c])*opacity)
    }
   }
  }
 }
})
globalThis.document={createElement:makeCanvas}
const painted=paintIsland(()=>-1.6,()=>1e6).image
delete globalThis.document

// 384 texels represent exactly 18 m at the prototype's 1536 / 72 scale.
// Retain the old painting wholesale inside the patch; only crossfade mirrored
// samples in an 18 texel margin to make sampling across a seam continuous.
const side=384,margin=18,patch=new Uint8Array(side*side*3)
const smooth=n=>n*n*(3-2*n)
const weight=n=>.5*(1-smooth(Math.min(1,Math.min(n,side-1-n)/margin)))
const sample=(x,y,c)=>painted.pixels[(x+385+(y+854)*painted.width)*3+c]
const lerp=(a,b,t)=>a+(b-a)*t
for(let y=0;y<side;y++)for(let x=0;x<side;x++){
 const a=weight(x),b=weight(y),X=side-1-x,Y=side-1-y
 for(let c=0;c<3;c++){
  const front=lerp(sample(x,y,c),sample(X,y,c),a)
  const back=lerp(sample(x,Y,c),sample(X,Y,c),a)
  patch[(x+y*side)*3+c]=Math.round(lerp(front,back,b))
 }
}
for(let n=0;n<side;n++)for(let c=0;c<3;c++){
 if(patch[(n*side)*3+c]!==patch[(n*side+side-1)*3+c]
  ||patch[n*3+c]!==patch[((side-1)*side+n)*3+c])throw Error('Sand patch does not wrap')
}
const crc32=b=>{
 let crc=-1
 for(const x of b){
  crc^=x
  for(let k=0;k<8;k++)crc=crc>>>1^((crc&1)?0xedb88320:0)
 }
 return (crc^-1)>>>0
}
function chunk(name,body){
 const key=Buffer.from(name),out=Buffer.alloc(12+body.length)
 out.writeUInt32BE(body.length);key.copy(out,4);body.copy(out,8)
 out.writeUInt32BE(crc32(out.subarray(4,8+body.length)),8+body.length)
 return out
}
const ihdr=Buffer.alloc(13)
ihdr.writeUInt32BE(side);ihdr.writeUInt32BE(side,4);ihdr[8]=8;ihdr[9]=2
const lines=Buffer.alloc(side*(side*3+1))
for(let y=0;y<side;y++){
 const k=y*(1+side*3);lines[k]=1
 for(let x=0;x<side*3;x++)lines[k+x+1]=patch[y*side*3+x]-(x>=3?patch[y*side*3+x-3]:0)
}
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),
 chunk('IDAT',deflateSync(lines,{level:9})),chunk('IEND',Buffer.alloc(0))])
const base64=png.toString('base64')
const source='// Original GOAT sand, baked by bake-south-beach-sand.mjs. Do not edit by hand.\nexport const beachPaint=\'data:image/png;base64,\'\n'+
 base64.match(/.{1,120}/g).map(s=>' +\''+s+'\'').join('\n')+'\n'
writeFileSync(new URL('./south-beach-sand-paint.js',import.meta.url),source)
console.log(side+' x '+side+', '+png.length+' B; contiguous borders')
