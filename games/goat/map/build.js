import {buildSync} from 'esbuild'
import fs from 'node:fs'
const code=buildSync({entryPoints:['flight.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
const read=f=>fs.readFileSync(f,'utf8')
fs.writeFileSync('index.html',read('shell.html').replace('/*bundle*/',()=>code.replaceAll('</script','<\\/script'))+'<!--'+read(new URL('../LICENSE',import.meta.resolve('three')))+'-->')
