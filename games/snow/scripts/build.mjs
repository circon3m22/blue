import {build} from 'esbuild';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist');
const result=await build({
  absWorkingDir:root,entryPoints:['src/entry.tsx'],outfile:'dist/game.js',
  bundle:true,platform:'browser',format:'iife',jsx:'automatic',minify:true,
  target:['safari15.4','es2020'],loader:{'.svg':'dataurl','.woff2':'dataurl','.png':'dataurl'},
  define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_BASE_PATH':'""'},
  write:false,metafile:true
});
const scriptFile=result.outputFiles.find(file=>file.path.endsWith('.js'));
const styleFile=result.outputFiles.find(file=>file.path.endsWith('.css'));
const js=scriptFile.text,css=styleFile.text;

function documentHtml(styles,script) {
  return `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#50697d">
<title>Knopik SNOW — Северный перевал</title>
${styles}
</head><body><div id="root"></div>${script}</body></html>
`;
}
await mkdir(out,{recursive:true});
for(const file of result.outputFiles)await writeFile(file.path,file.contents);
await writeFile(path.join(out,'index.html'),documentHtml(
  `<link rel="stylesheet" href="./game.css?v=${encodeURIComponent(styleFile.hash)}">`,
  `<script defer src="./game.js?v=${encodeURIComponent(scriptFile.hash)}"></script>`
));
await writeFile(path.join(root,'Knopik-SNOW.html'),documentHtml('<style>'+css+'</style>','<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>'));
console.log(`Built Knopik SNOW with ${Object.keys(result.metafile.inputs).filter(name=>name.startsWith('go/app/')).length} Knopik GO modules and styles.`);
