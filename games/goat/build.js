import {buildSync} from 'esbuild'
import fs from 'node:fs'
const js=buildSync({entryPoints:['entry.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
const dir='../snow/lab/audio/'
const credits=fs.readFileSync(dir+'credits.txt','utf8')+`
Goat: pop1, pop2 — 22 Pistol, 22 Magnum (excerpts layered and equalized), Gunshots by kurt, CC0
https://opengameart.org/content/gunshots
Goat: yelp1, yelp2 — Sad Dog 1 (trimmed and filtered), Dog sounds by pauliuw, CC0
https://opengameart.org/content/dog-sounds
`
const standalone=process.argv.includes('--offline')
const clips={}
if(standalone)for(const file of fs.readdirSync(dir).filter(name=>name.endsWith('.mp3'))){
 clips[file.slice(0,-4)]='data:audio/mpeg;base64,'+fs.readFileSync(dir+file).toString('base64')
}
const code=(standalone?'window.knopikAudio='+JSON.stringify(clips)+';':'')+js
fs.writeFileSync(standalone?'Knopik3D.html':'index.html',fs.readFileSync('shell.html','utf8').replace('/*bundle*/',()=>code.replaceAll('</script','<\\/script'))+'<!--'+credits+'\n'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'-->')
