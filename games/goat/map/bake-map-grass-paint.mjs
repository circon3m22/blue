import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {deflateSync} from 'node:zlib'
import {paintIsland} from '../bay.js'
import {height} from '../coast.js'

const trail=z=>1.9*Math.sin(z*.44)-.16*z
export const side=256,worldSpan=72*side/1536
function fakeCanvas(){
 return {width:0,height:0,getContext(){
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
 }}
}
const oldPaint=()=>{
 const earlier=globalThis.document
 globalThis.document={createElement:fakeCanvas}
 try{return paintIsland(height,trail).image}
 finally{if(earlier)globalThis.document=earlier;else delete globalThis.document}
}
const lerp=(a,b,t)=>a+(b-a)*t
export function samplePainter(){
 const {width:w,height:h,pixels}=oldPaint(),row=w+1
 const sums=new Uint32Array((h+1)*row)
 for(let y=1;y<=h;y++)for(let x=1,count=0;x<=w;x++){
  const i=3*((y-1)*w+x-1),[r,g,b]=pixels.subarray(i,i+3)
  count+=Number(g>r+6&&g>b+17)
  sums[y*row+x]=sums[(y-1)*row+x]+count
 }
 let best=0,startX=0,startZ=0
 for(let y=2;y+side<h;y+=2)for(let x=2;x+side<w;x+=2){
  const n=sums[(y+side)*row+x+side]-sums[(y+side)*row+x]-sums[y*row+x+side]+sums[y*row+x]
  if(n>best){best=n;startX=x;startZ=y}
 }
 // No pale sand, paths or animated pixels from the bay. The source's
 // seeded light and dark brush marks are copied verbatim inside the patch.
 if(best<side*side*.978)throw Error('Original grass swatch overlaps bare soil')
 const patch=new Uint8Array(side*side*3)
 const weight=n=>{const t=Math.min(1,Math.min(n,side-1-n)/17);return .5*(1-t*t*(3-2*t))}
 const at=(x,y,c)=>pixels[((x+startX)+(y+startZ)*w)*3+c]
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const a=weight(x),b=weight(y),X=side-1-x,Y=side-1-y
  for(let c=0;c<3;c++)patch[(x+y*side)*3+c]=Math.round(lerp(lerp(at(x,y,c),at(X,y,c),a),lerp(at(x,Y,c),at(X,Y,c),a),b))
 }
 return {patch,startX,startZ,greenRatio:best/(side*side),source:pixels,sourceWidth:w}
}
const table=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1
 return i
})
function chunk(name,body){
 const key=Buffer.from(name),out=Buffer.alloc(12+body.length)
 out.writeUInt32BE(body.length);key.copy(out,4);body.copy(out,8)
 let crc=0xffffffff
 for(const x of out.subarray(4,8+body.length))crc=table[(crc^x)&255]^(crc>>>8)
 out.writeUInt32BE((crc^0xffffffff)>>>0,8+body.length)
 return out
}
export function generate(){
 const {patch}=samplePainter(),ihdr=Buffer.alloc(13)
 ihdr.writeUInt32BE(side);ihdr.writeUInt32BE(side,4);ihdr[8]=8;ihdr[9]=2
 const lines=Buffer.alloc(side*(side*3+1)),stride=side*3
 for(let y=0;y<side;y++){
  const k=y*(1+stride);lines[k]=1
  for(let x=0;x<stride;x++)lines[k+x+1]=patch[y*stride+x]-(x>=3?patch[y*stride+x-3]:0)
 }
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),
  chunk('IDAT',deflateSync(lines,{level:9})),chunk('IEND',Buffer.alloc(0))])
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const png=generate(),s=png.toString('base64')
 const source="// Original GOAT green field, sampled with bake-map-grass-paint.mjs.\nexport const mapGrassPaint='data:image/png;base64,'\n"+
  s.match(/.{1,120}/g).map(a=>" +'"+a+"'").join('\n')+'\n'
 writeFileSync(new URL('./map-grass-paint.js',import.meta.url),source)
 console.log(side+' x '+side+', '+png.length+' B; original painter in world metres')
}
