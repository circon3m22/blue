import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile,stat} from 'node:fs/promises';
import {join,relative,sep} from 'node:path';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function walk(dir){
  const list=await readdir(dir,{withFileTypes:true});
  return (await Promise.all(list.filter(e=>!e.name.startsWith('.')).map(e=>e.isDirectory()?walk(join(dir,e.name)):e.isFile()?[join(dir,e.name)]:[]))).flat().sort();
}
const posix=p=>p.split(sep).map(encodeURIComponent).join('/');
// Called by the Pages assembler after copying the actual GO2 and Snow assets.
// This pack is deliberately separate from launcher-managed games and does not
// install anything until the player explicitly requests an offline copy.
export async function buildGo2Offline(target){
  const dir=join(target,'go2'),snow=join(target,'games','snow','audio');
  const game=(await walk(dir)).filter(file=>{
    const path=relative(dir,file).split(sep).join('/');
    return !/^(?:tests|scripts|downloads|trailer)\//.test(path)&&!/^offline-(?:sw|manifest)\.js$/.test(path);
  });
  for(const name of ['index.html','winter.html','landscape.html','app.webmanifest','offline.js'])if(!(await stat(join(dir,name),{throwIfNoEntry:false}))?.isFile())throw Error('Missing GO2 offline entry '+name);
  const snowFiles=(await walk(snow)).filter(file=>/\.(?:mp3|wav|ogg|txt)$/i.test(file));
  if(!snowFiles.length)throw Error('Missing GO2 sibling ambience dependency');
  const entries=await Promise.all([...game,...snowFiles].map(async file=>{
    const bytes=await readFile(file);return [posix(relative(dir,file)),bytes.length,sha(bytes)];
  }));
  entries.sort((a,b)=>a[0].localeCompare(b[0],'en'));
  // Include worker itself in the release identity without treating it as a
  // controlled page resource. A worker-code update cannot share a live cache.
  const worker=sha(await readFile(join(dir,'offline-sw.js'))),release=sha(JSON.stringify({entries,worker})).slice(0,20);
  const manifest={format:1,release,bytes:entries.reduce((n,[,size])=>n+size,0),entries};
  await writeFile(join(dir,'offline-manifest.js'),'self.GO2_OFFLINE_MANIFEST='+JSON.stringify(manifest)+';\n');
  return manifest;
}
