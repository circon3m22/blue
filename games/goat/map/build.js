import {buildSync} from 'esbuild'
import fs from 'node:fs'
import {generate as bakeBattle} from './bake-south-beach-battle.mjs'
import {generateSwampBattle} from './bake-swamp-battle.mjs'
bakeBattle();generateSwampBattle()
// These seven cuts are inline in the source game, not deployed MP3 URLs.
// Full source checkouts regenerate them; sparse GOAT builds use the tracked copy.
const soundSource=new URL('../../snow/lab/recordings.json',import.meta.url)
const soundCopy=new URL('./south-beach-recordings.json',import.meta.url)
if(fs.existsSync(soundSource)){
 const ids=['action1','action2','action3','action4','boom1','rattle1','rattle2']
 const originals=JSON.parse(fs.readFileSync(soundSource,'utf8'))
 const selected=Object.fromEntries(ids.map(id=>{
  if(!originals[id]?.startsWith('data:audio/'))throw new Error('Mini-island sound not available: '+id)
  return [id,originals[id]]
 }))
 const data=JSON.stringify(selected)
 if(!fs.existsSync(soundCopy)||fs.readFileSync(soundCopy,'utf8')!==data)fs.writeFileSync(soundCopy,data)
}
const code=buildSync({entryPoints:['flight.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
const read=f=>fs.readFileSync(f,'utf8')
// Keep the beach interface on the same bundled pixel font as the prototype.
const font=read(new URL('../shell.html',import.meta.url)).match(/^@font-face\{font-family:Tiny;[^\n]+$/m)?.[0]
if(!font)throw new Error('Goat prototype pixel font is missing')
const fontLicense=read(new URL('../OFL.txt',import.meta.url))
const audioCredits=`
GOAT southern beach audio: the original recordings at ../../snow/audio/ (full credits: ../../snow/audio/credits.txt).
Sea waves — Ganesh Mohan T, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Sea_waves.wav
Wind sounds 2020-05-10 1625 — Robert EA Harvey, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Wind_sounds_2020-05-10_1625.mp3
Bourne woods windy 2020-05-05 0757 — Robert EA Harvey, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Bourne_woods_windy_2020-05-05_0757.mp3
Bathtub water splashes — gradha, public domain; Gull 1 / Gull 2 — avphillips, public domain.
Sand — worthahep88, CC0 1.0; water — AGFX, CC BY 3.0; choppy — Sheyvan, CC0 1.0; cracky — Benboncan, CC BY 3.0.
Gunshot effects: Gunshots (kurt), dog sounds (pauliuw), CC0, from the original GOAT clips.
Recordings use the same cuts as the original GOAT. Playback uses regional gain, filtering and stereo pan.
`
fs.writeFileSync('index.html',read('shell.html').replace('/*beach-font*/',()=>font).replace('/*bundle*/',()=>code.replaceAll('</script','<\\/script'))+'<!--'+read(new URL('../LICENSE',import.meta.resolve('three')))+'\n'+fontLicense+audioCredits+'-->')
