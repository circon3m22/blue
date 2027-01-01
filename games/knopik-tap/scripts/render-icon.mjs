// Run from games/knopik-tap with CHROME pointing to Chromium.
// Requires Playwright, WebGL2 and ImageMagick. No external assets or requests.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const photo = readFileSync('source-assets/knopik/knopik-happy.png').toString('base64');
const fragment = readFileSync('scripts/icon.frag','utf8');
const dir = mkdtempSync(join(tmpdir(),'knopik-icon-'));
const documentSource = `<!doctype html><canvas width="2048" height="2048"></canvas>
<img src="data:image/png;base64,${photo}">
<script>
onload=()=>{
  try {
    const canvas=document.querySelector('canvas');
    const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true});
    const program=gl.createProgram();
    function attach(type,source){
      const s=gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    attach(gl.VERTEX_SHADER,'#version 300 es\\nvoid main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}');
    attach(gl.FRAGMENT_SHADER,${JSON.stringify(fragment)});
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniform1f(gl.getUniformLocation(program,'edge'),canvas.width);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,document.images[0]);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.drawArrays(gl.TRIANGLES,0,3);
    document.body.textContent=canvas.toDataURL();
  } catch(e){ document.body.textContent=String(e); }
};
</script>`;
import { createRequire } from 'node:module';
const { chromium }=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME, args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage();
page.on('pageerror', e => console.error(e));
await page.setContent(documentSource);
const html=await page.content();
await browser.close();
const png=html.match(/<body>data:image\/png;base64,([^<]+)/)?.[1];
if(!png)throw Error(html.slice(-300));
const master=join(dir,'icon.png');
writeFileSync(master,Buffer.from(png,'base64'));
function exportPng(size,path) {
  execFileSync('convert',[master,'-resize',size+'x'+size,'-strip','PNG24:'+path]);
}
exportPng(900,'../../launcher/assets/library/knopik-tap.png');
for(const size of [192,512,180]){
  const name=size===180?'apple-touch-icon':'icon-'+size;
  for(const suffix of ['','-v2'])exportPng(size,'public/'+name+suffix+'.png');
}
exportPng(64,join(dir,'small.png'));
const small=readFileSync(join(dir,'small.png')).toString('base64');
writeFileSync('public/favicon.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="64" height="64" href="data:image/png;base64,${small}"/></svg>\n`);
