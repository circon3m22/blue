"""Bake the 128px palm shader with Chromium, then rebuild the GO2 icon family."""
from pathlib import Path
import base64, os, shutil, subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    pixels = page.evaluate("""frag=>{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=128;
        const gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
        const program=gl.createProgram();
        const vertex=`#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`;
        for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
            const shader=gl.createShader(type);
            gl.shaderSource(shader,src);
            gl.compileShader(shader);
            if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
            gl.attachShader(program,shader);
        }
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        gl.drawArrays(gl.TRIANGLES,0,3);
        return canvas.toDataURL().split(',')[1];
    }""", (root/'go2-palm.frag').read_text())
    browser.close()
(root/'go2-palm-pattern.png').write_bytes(base64.b64decode(pixels))
subprocess.run(['node','go2-icon.mjs','--bake'],cwd=root,check=True)
