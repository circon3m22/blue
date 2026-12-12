// Run from the repository root. See README.md for compiler and audio steps.
import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {resolve, join} from 'node:path';
import {mkdir} from 'node:fs/promises';

const [shot, folder, executable, workers='8'] = process.argv.slice(2);
if (!folder || !['intro','ending'].includes(shot)) {
  throw new Error('render.mjs intro|ending output-directory [executable] [worker-count]');
}
const dest = resolve(folder);
await mkdir(dest, {recursive:true});
const title = shot === 'intro' ? 'Prologue' : 'Finale';
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const source = join(dest,'master-' + shot + '.mp4');
const files = ['-i',source,'-i',join(dest,shot + '.wav'),'-map','0:v:0','-map','1:a:0'];
const audio = ['-af','volume=1.5dB','-c:a','aac','-ar','48000','-movflags','+faststart','-t','40'];
const encoder = ['-c:v','libx264','-pix_fmt','yuv420p'];
const options = ['-hide_banner','-y','-loglevel','error'];
function run(cmd,args,stdio='inherit'){
  const child = spawn(cmd,args,{stdio,windowsHide:true});
  const done = new Promise((ok,fail)=>{
    child.once('error',fail);
    child.once('close',code=>code===0?ok():fail(new Error(cmd+' exited with '+code)));
  });
  return {child,done};
}
if(executable){
  const renderer = run(resolve(executable),[shot,'2560','1440','24','0','960',workers],['ignore','pipe','inherit']);
  const encode = run(ffmpeg,[...options,'-f','rawvideo','-pix_fmt','rgb24','-s','2560x1440','-r','24',
      '-i','-','-vf','scale=1920:1080:flags=lanczos',...encoder,'-preset','veryfast','-threads','4',
      '-crf','15','-movflags','+faststart',source],['pipe','ignore','inherit']);
  try{
    await Promise.all([renderer.done,encode.done,pipeline(renderer.child.stdout,encode.child.stdin)]);
  }catch(error){
    renderer.child.kill();
    encode.child.kill();
    throw error;
  }
}
await run(ffmpeg,[...options,...files,'-c:v','copy',...audio,'-b:a','192k',join(dest,'Ottisk-'+title+'.mp4')]).done;
await run(ffmpeg,[...options,...files,'-vf','hqdn3d=1.2:1.0:1.5:1.2',...encoder,'-threads','6','-preset','medium','-crf','22',
    ...audio,'-b:a','144k',join(dest,title.toLowerCase()+'.mp4')]).done;
