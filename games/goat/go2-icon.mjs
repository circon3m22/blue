// The same 5x7 pixel lettering and yellow key as the title, stacked for the app tile.
import {writeFileSync} from 'node:fs'
import {deflateSync,crc32} from 'node:zlib'
const file=name=>new URL('../../go2/'+name,import.meta.url)
const n=192,raw=Buffer.alloc(n*n*3)
const rgb=hex=>[hex>>16,hex>>8&255,hex&255]
function stamp(x,y,tint){
 x=Math.round(x);y=Math.round(y)
 if(x>=0&&x<n&&y>=0&&y<n)raw.set(rgb(tint),(y*n+x)*3)
}
function rect(x,y,w,h,tint){
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)stamp(x+i,y+j,tint)
}
const ink=0x291734,shadow=0x5e2c51
const sky=[0x432776,0x964496,0xe56496,0xff8993,0xfea075].map(rgb)
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const t=(y+((x^y)&1)*2)/49,k=Math.floor(t)
 raw.set(sky[k].map((v,i)=>Math.round(v+(sky[k+1][i]-v)*(t-k))),(y*n+x)*3)
}
for(let i=0;i<42;i++)stamp((i*71)%192,(i*i*37+7)%52,0xf5aac5)
for(const [x,y] of [[58,15],[133,33],[98,22],[171,28]]){
 rect(x-2,y,5,1,0xf8b5c3);rect(x,y-2,1,5,0xffdfbb)
}
function palm(x,y,h,drift,tint){
 for(let j=0;j<h;j++){
   const t=j/h
   rect(x+drift*t*(2-t),y+j,4+Math.floor(t*9),1,tint)
 }
 for(let k=0;k<11;k++){
   const a=k*2.4,dx=Math.sin(a)*h*.48,dy=(.37*Math.cos(a)+.21)*h*.65
   for(let j=0;j<=96;j++){
     const t=j/96,X=x+dx*t,Y=y+dy*t-h*t*(1-t)*.41
     rect(X,Y,2,2,tint)
     const depth=h*.062*Math.sin(Math.PI*t)*(.62+.38*Math.cos(53*t))
     for(let q=1;q<depth;q++)rect(X+q*dx/h,Y+q,2,2,tint)
   }
 }
}
palm(162,14,140,38,0x522563)
palm(22,24,159,-38,0x28194b)
palm(13,176,137,-26,0x81305f)
palm(180,173,150,20,0x60205a)
palm(143,181,70,-8,0x75235a)
const glyph={K:[17,18,20,24,20,18,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],I:[31,4,4,4,4,4,31],G:[14,17,16,23,17,17,14],2:[14,17,1,6,8,16,31]}
function type(word,x,y,unit,step,stroke,tint,width=unit){
 for(const [i,c] of [...word].entries())glyph[c].forEach((bits,j)=>{
   for(let a=0;a<5;a++)if(bits&(16>>a))
     rect(x+i*step+a*width-stroke,y+j*unit-stroke,width+2*stroke+1,unit+2*stroke+1,tint)
 })
}
type('KNOPIK',16,49,4,28,4,shadow)
type('KNOPIK',16,46,4,28,4,ink)
type('KNOPIK',16,42,4,28,4,ink)
type('KNOPIK',16,42,4,28,0,0xfff3d4)
function key(y,tint){
 rect(12,y,168,85,tint);rect(6,y+6,180,73,tint)
}
key(90,shadow);key(85,ink);key(80,ink)
rect(13,86,166,70,0xffd33e)
rect(13,86,166,4,0xfff6a4)
rect(13,155,166,4,0xe68c24)
type('GO2',19,94,8,54,0,ink,9)
function word(x){const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(type,data=Buffer.alloc(0)){
 const block=Buffer.concat([Buffer.from(type),data])
 return Buffer.concat([word(data.length),block,word(crc32(block))])
}
for(const size of [180,192,512,1024,32]){
 if(size===32){
  // Draw the favicon on whole output pixels.
  rect(0,39,192,41,ink)
  rect(15,92,162,62,0xffd33e)
  type('GO2',24,102,6,54,0,ink)

  const tiny={K:[5,5,6,5,5],N:[5,7,7,7,5],O:[7,5,5,5,7],P:[7,5,7,4,4],I:[7,2,2,2,7]}
  ;[...'KNOPIK'].forEach((ch,i)=>tiny[ch].forEach((bits,y)=>{
   for(let x=0;x<3;x++)if(bits&(4>>x))rect(18+30*i+6*x,42+6*y,6,6,0xfff3d4)
  }))
 }
 const scan=Buffer.alloc(size*(size*3+1))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const p=3*(Math.floor((y+.5)*n/size)*n+Math.floor((x+.5)*n/size))
  raw.copy(scan,y*(size*3+1)+x*3+1,p,p+3)
 }
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([word(size),word(size),Buffer.from([8,2,0,0,0])])),
  chunk('IDAT',deflateSync(scan)),chunk('IEND')])
 writeFileSync(file('icon-'+size+'.png'),png)
}
