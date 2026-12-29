// Run from go2 with Node + Playwright to regenerate lossless GPU input from the fallback painters.
const {chromium}=require('playwright'),fs=require('node:fs'),zlib=require('node:zlib')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
 try{
 const p=await b.newPage(),read=file=>fs.readFileSync(file,'utf8')
 const html=read('index.html'),tree=read('tree-surface.js')
 for(const [name,source] of [
   ['trees',tree.slice(tree.indexOf('const n=512,canvas'),tree.indexOf('return pixels'))+'return pixels'],
   ['ground',html.match(/function tm\(i\) \{[^}]*\}/)[0]+html.slice(html.indexOf('const size=512, pad=16'),html.indexOf('return texture(bytes,sheet.width,sheet.height)'))+'return bytes']
 ]){
   const data=await p.evaluate(src=>{
     const bytes=new Function(src)()
     let str=''
     for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384))
     return btoa(str)
   },source)
   const raw=Buffer.from(data,'base64')
   const path=name+'.rgba.bin'
   fs.writeFileSync(path,zlib.deflateSync(raw,{level:9}))
   console.log(path,raw.length,fs.statSync(path).size)
 }
 }finally{await b.close()}
})()
