// Rebuild the app artwork from the approved illustrated palm's actual contour
// and exact in-game Campaign.brand() wordmark. Run from any directory.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const sharp=createRequire(new URL('../knopik-go/package.json',import.meta.url))('sharp');
const file=name=>new URL('../../go2/'+name,import.meta.url);
const campaign=readFileSync(file('campaign.js'),'utf8');
const start=campaign.indexOf('function brand(){');
const end=campaign.indexOf('// Preferences shared',start);
const logo=runInNewContext('('+campaign.slice(start,end).trim()+')()');
const source=readFileSync(new URL('./go2-icon-background.png',import.meta.url));
const {data,info}=await sharp(source).removeAlpha().raw().toBuffer({resolveWithObject:true});
const n=256;
if(info.width!==n||info.height!==n||info.channels!==3)throw Error('Expected the opaque native pixel-art palm source');
// Isolate the exact approved palm by measuring contrast against the unoccupied
// left/right sky of every row. Do not invent or redraw a different tree.
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const mask=new Uint8Array(n*n);
for(let y=0;y<n;y++){
 const bg=[0,1,2].map(c=>median([...Array.from({length:12},(_,x)=>data[(y*n+x)*3+c]),...Array.from({length:12},(_,x)=>data[(y*n+n-1-x)*3+c])]));
 for(let x=0;x<n;x++){
  const i=y*n+x,p=i*3;
  mask[i]=Math.hypot(data[p]-bg[0],data[p+1]-bg[1],data[p+2]-bg[2])>18?1:0;
 }
}
// A single pixel morphological closing keeps the leaf silhouette continuous;
// the largest connected component removes any residual sky dither.
function morph(input,expand,r=1){
 const out=new Uint8Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let v=expand?0:1;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
   const X=Math.max(0,Math.min(n-1,x+dx)),Y=Math.max(0,Math.min(n-1,y+dy));
   v=expand?Math.max(v,input[Y*n+X]):Math.min(v,input[Y*n+X]);
  }
  out[y*n+x]=v;
 }
 return out;
}
const clean=morph(morph(mask,true),false);
const visited=new Uint8Array(n*n);let biggest=[];
for(let i=0;i<clean.length;i++)if(clean[i]&&!visited[i]){
 const queue=[i];visited[i]=1;
 for(let j=0;j<queue.length;j++){
  const p=queue[j],x=p%n,y=Math.floor(p/n);
  for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
   if(a<0||b<0||a>=n||b>=n)continue;
   const q=b*n+a;if(clean[q]&&!visited[q]){visited[q]=1;queue.push(q);}
  }
 }
 if(queue.length>biggest.length)biggest=queue;
}
const silhouette=new Uint8Array(n*n);for(const i of biggest)silhouette[i]=1;
const eroded=morph(silhouette,false,3);
const contour=silhouette.map((v,i)=>v&&!eroded[i]?1:0);
// Compact row-run paths preserve the same sharp native shapes.
function path(mask){
 let d='';
 for(let y=0;y<n;y++)for(let x=0;x<n;){
  if(!mask[y*n+x]){x++;continue;}
  const start=x;while(x<n&&mask[y*n+x])x++;
  const w=x-start;d+=`M${start} ${y}h${w}v1h-${w}z`;
 }
 return d;
}
const layout=[
 // Large and small motifs alternate across an angled, staggered arrangement.
 // Their silhouettes are the same exact palm, differently mirrored / cropped.
 {x:23,y:61,s:.51,a:-23,m:1,fill:'#472a58',stroke:'#85608f'},
 {x:124,y:42,s:.37,a:14,m:-1,fill:'#39234c',stroke:'#6c4a79'},
 {x:228,y:63,s:.55,a:22,m:1,fill:'#422650',stroke:'#805c89'},
 {x:-4,y:147,s:.36,a:19,m:-1,fill:'#352145',stroke:'#62426f'},
 {x:263,y:149,s:.35,a:-19,m:1,fill:'#352145',stroke:'#62426f'},
 {x:47,y:214,s:.49,a:15,m:-1,fill:'#422650',stroke:'#805c89'},
 {x:154,y:240,s:.36,a:-22,m:1,fill:'#39234c',stroke:'#6c4a79'},
 {x:246,y:225,s:.51,a:-12,m:-1,fill:'#472a58',stroke:'#85608f'},
];
const pattern=layout.map(({x,y,s,a,m,fill,stroke})=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s*m} ${s}) translate(-128 -128)">
<use xlink:href="#palm-shape" fill="${fill}"/><use xlink:href="#palm-outline" fill="${stroke}"/>
</g>`).join('\n');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="256" viewBox="0 0 256 256" shape-rendering="crispEdges">
<title>KNOPIK GO2</title>
<defs>
<radialGradient id="tropical" cx="52%" cy="58%" r="74%">
<stop stop-color="#422951"/><stop offset=".64" stop-color="#301d42"/><stop offset="1" stop-color="#20142e"/>
</radialGradient>
<path id="palm-shape" data-source-sha256="${createHash('sha256').update(source).digest('hex')}" d="${path(silhouette)}"/>
<path id="palm-outline" data-palm-contour="approved-centered-palm" d="${path(contour)}"/>
</defs>
<rect width="256" height="256" fill="url(#tropical)"/>
${pattern}
<g data-app-icon-lettermark="KNOPIK GO2" transform="translate(128 128) scale(0.875) translate(-131 -26)">${logo}</g>
</svg>\n`;
writeFileSync(file('icon.svg'),svg);
const native=await sharp(Buffer.from(svg)).removeAlpha().png({compressionLevel:9}).toBuffer();
for(const size of [32,180,192,512,1024]){
 const png=await sharp(native).resize(size,size,{kernel:'nearest'}).removeAlpha().png({compressionLevel:9}).toBuffer();
 writeFileSync(file('icon-'+size+'.png'),png);
}
// The PNG identity travels with every canonical app icon / launcher reference.
const token='pattern-'+createHash('sha256').update(readFileSync(file('icon-512.png'))).digest('hex').slice(0,10);
for(const name of ['index.html','winter.html','landscape.html','app.webmanifest','trailer/index.html','../launcher/index.html']){
 const path=file(name),html=readFileSync(path,'utf8');
 const next=html.replace(/(icon-(?:32|180|192|512)\.png\?v=)[a-z\d-]+/g,'$1'+token);
 if(next!==html)writeFileSync(path,next);
}
