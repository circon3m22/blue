import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const file=name=>new URL('../'+name,import.meta.url);
test('GO2 launcher uses a content-addressed, lossless 1920×1080 wallpaper with native 640×360 pixel blocks',()=>{
 const html=readFileSync(file('launcher/index.html'),'utf8');
 const entry=html.match(/id:'go2',[^\n]*wallpaper:'(go2-coast-([0-9a-f]{12})\.webp)'/);
 assert.ok(entry,'the GO2 card must reference its own content-addressed wallpaper');
 const path=file('launcher/assets/library/'+entry[1]);
 const bytes=readFileSync(path);
 assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,12),entry[2]);
 assert.equal(bytes.subarray(0,4).toString(),'RIFF');
 assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 const offset=bytes.indexOf('VP8L',12);
 assert.ok(offset>=12,'lossless WebP is required to preserve the sharp pixel grid');
 assert.equal(bytes[offset+8],0x2f);
 const dims=bytes.readUInt32LE(offset+9);
 assert.equal((dims&0x3fff)+1,1920);
 assert.equal(((dims>>>14)&0x3fff)+1,1080);
 const rgb=execFileSync('ffmpeg',['-v','error','-i',path.pathname,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:10_000_000});
 assert.equal(rgb.length,1920*1080*3);
 for(let y=0;y<1080;y++)for(let x=0;x<1920;x++){
  const pixel=(y*1920+x)*3,base=((y-y%3)*1920+x-x%3)*3;
  if(rgb[pixel]!==rgb[base]||rgb[pixel+1]!==rgb[base+1]||rgb[pixel+2]!==rgb[base+2])throw Error(`blurred native pixel block at ${x},${y}`);
 }
 assert.ok(readFileSync(file('launcher/assets/library/go2-coast.webp')).length>0,'keep old wallpaper for already-open tabs');
});
