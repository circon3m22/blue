import {build, context} from 'esbuild';
import {mkdir, writeFile, readFile, readdir, cp} from 'node:fs/promises';
import {basename} from 'node:path';
import {fileURLToPath} from 'node:url';

const options={
  entryPoints:{lab:'lab/index.tsx',story:'lab/story.ts'},
  outdir:'.lab',bundle:true,platform:'browser',format:'iife',jsx:'automatic',
  target:['safari15.4','es2020'],loader:{'.svg':'dataurl','.woff2':'dataurl','.png':'dataurl'},
  define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_BASE_PATH':'""'},
};
const head=`<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="#17253c">
<title>Knopik SNOW · Корда</title>
<link rel="icon" href="data:,">
<script>
const story=location.hash!=='#beach'&&location.hash!=='#island';
addEventListener('hashchange',()=>{if(story!==(location.hash!=='#beach'&&location.hash!=='#island'))location.reload()});
</script>`;
const body='</head><body style="margin:0"><div id="root"></div>';
const end='</body></html>\n';
await mkdir('.lab', {recursive:true});

function page(snow,beach){
  return head+body+`<script>
const [css,js]=story?${JSON.stringify(snow)}:${JSON.stringify(beach)};
const sheet=document.createElement('link');
sheet.rel='stylesheet';
sheet.href=css;
document.head.append(sheet);
const game=document.createElement('script');
game.src=js;
document.body.append(game);
</script>`+end;
}

export async function bundle(publish=false){
  const result=await build({...options,minify:true,write:false});
  const files=Object.fromEntries(result.outputFiles.map(f=>[basename(f.path),f.text]));
  const sounds={};
  for(const name of await readdir('lab/audio')){
    if(name.endsWith('.mp3'))sounds[name.slice(0,-4)]='data:audio/mpeg;base64,'+(await readFile('lab/audio/'+name)).toString('base64');
  }
  const credits=await readFile('lab/audio/credits.txt','utf8');
  const inline=code=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>';
  const styles='<style id="beach-css">'+files['lab.css']+'</style><style id="story-css">'+files['story.css']+'</style>';
  const output=head+styles+inline("document.getElementById(story?'beach-css':'story-css').remove()")+body+
    inline('window.knopikAudio='+JSON.stringify(sounds)+'; window.knopikCredits='+JSON.stringify(credits)+';')+
    inline('if(story){'+files['story.js']+'\n}else{'+files['lab.js']+'\n}')+end;
  await writeFile('.lab/Knopik-Lab.html',output);
  console.log('Готово .lab/Knopik-Lab.html, '+(Buffer.byteLength(output)/1048576).toFixed(2)+' МБ');
  if(!publish)return;
  await writeFile('Knopik-SNOW.html',output);
  await mkdir('dist',{recursive:true});
  const urls={};
  for(const file of result.outputFiles){
    const name=basename(file.path).replace(/^lab\./,'game.');
    urls[name]='./'+name+'?v='+encodeURIComponent(file.hash);
    await writeFile('dist/'+name,file.contents);
  }
  await cp('lab/audio','dist/audio',{recursive:true});
  await writeFile('dist/index.html',page([urls['story.css'],urls['story.js']],[urls['game.css'],urls['game.js']]));
}

async function dev(){
  const html=page(['./story.css','./story.js'],['./lab.css','./lab.js']);
  await cp('lab/audio','.lab/audio',{recursive:true});
  await writeFile('.lab/index.html',html);
  const ctx=await context(options);
  await ctx.watch();
  const {port}=await ctx.serve({servedir:'.lab',port:3000,host:'127.0.0.1'});
  console.log('Knopik · http://localhost:'+port);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--offline'))await bundle();
  else await dev();
}
