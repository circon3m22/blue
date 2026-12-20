import {buildSync} from 'esbuild'
import fs from 'node:fs'
const js=buildSync({entryPoints:['main.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('index.html',fs.readFileSync('shell.html','utf8').replace('/*bundle*/',()=>js.replaceAll('</script','<\\/script'))+'<!--'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'-->')
