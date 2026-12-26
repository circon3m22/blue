// Run from games/goat after npm install. Use the same winter stages, UI and voyage.
import {buildSync} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const code = buildSync({
  stdin: {contents: `import {start} from './winter.js'
    start(() => location.replace('./#arrival'))`,resolveDir:process.cwd()},
  define:{KORDA_WINTER:'true'}, bundle:true,minify:true,write:false
}).outputFiles[0].text
const read = path => readFileSync(path,'utf8')
const shell = read('shell.html')
  .replace('<button id="shore"','<button id="music"></button><button id="shore"')
  .replace('<script>/*bundle*/',()=>'<script src="./score.js"></script><script>'+code.replaceAll('</script','<\\/script'))
writeFileSync('../../korda/winter.html',shell+'<!--'+read('node_modules/three/LICENSE')+'-->')
