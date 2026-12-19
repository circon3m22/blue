import {round} from './math';
import type {Ctx} from './ground';

const ATLAS=2048;
export type Sprite={u:number;v:number;w:number;h:number;ox:number;oy:number};
export class Atlas {
  surface=document.createElement('canvas');
  c:Ctx;
  u=1; v=1; rowHeight=0;
  entries=new Map<string,Sprite>();
  constructor(){
    this.surface.width=this.surface.height=ATLAS;
    this.c=this.surface.getContext('2d')!;
    this.c.imageSmoothingEnabled=false;
  }
  add(id:string,w:number,h:number,ox:number,oy:number,paint:(c:Ctx)=>void){
    const existing=this.entries.get(id);
    if(existing)return existing;
    if(this.u+w+2>ATLAS){this.v+=this.rowHeight+2;this.u=1;this.rowHeight=0}
    if(this.v+h+2>ATLAS)throw Error('Atlas full at '+id);
    const c=this.c;
    const sprite={u:this.u,v:this.v,w,h,ox,oy};
    this.entries.set(id,sprite);
    c.save();c.beginPath();c.rect(this.u,this.v,w,h);c.clip();c.translate(this.u+ox,this.v+oy);
    paint(c);c.restore();
    this.u+=w+2;this.rowHeight=Math.max(this.rowHeight,h);
    return sprite;
  }
}
const vertex=`#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in vec4 source;
layout(location=2) in vec4 turn;
uniform vec2 viewport;
out vec2 uv;
out float opacity;
void main(){
  vec2 q=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vec2 p=rect.xy+mat2(turn.x,turn.y,-turn.y+turn.w,turn.x)*(rect.zw*q);
  gl_Position=vec4((p/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
  uv=(source.xy+source.zw*q)/${ATLAS}.;
  opacity=turn.z;
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D atlas;
in vec2 uv;
in float opacity;
out vec4 color;
void main(){color=texture(atlas,uv)*opacity;}`;

// Both sides of the SVG character use exactly the same sampling and
// pixel grid. The depth test belongs to a whole object, never to its parts.
class SpriteLayer {
  private gl:WebGL2RenderingContext|null;
  private fallback?:Ctx;
  private buffer?:WebGLBuffer;
  private viewport?:WebGLUniformLocation|null;
  private data=new Float32Array(12*16384);
  private count=0;
  private dirty=true;
  private left=0;private top=0;
  constructor(private canvas:HTMLCanvasElement,private atlas:Atlas){
    const gl=this.gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false});
    if(gl){
      this.init(gl);
      canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>this.init(gl));
    }else this.fallback=canvas.getContext('2d')!;
    canvas.dataset.renderer=gl?'WebGL 2':'Canvas 2D';
  }
  private init(g:WebGL2RenderingContext){
    const program=g.createProgram()!;
    for(const [type,src] of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment]] as const){
      const shader=g.createShader(type)!;
      g.shaderSource(shader,src);g.compileShader(shader);
      if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader)!);
      g.attachShader(program,shader);g.deleteShader(shader);
    }
    g.linkProgram(program);
    if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program)!);
    g.useProgram(program);
    this.viewport=g.getUniformLocation(program,'viewport');
    this.buffer=g.createBuffer()!;
    g.bindBuffer(g.ARRAY_BUFFER,this.buffer);g.bufferData(g.ARRAY_BUFFER,this.data.byteLength,g.DYNAMIC_DRAW);
    for(let i=0;i<3;i++){
      g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,48,i*16);g.vertexAttribDivisor(i,1);
    }
    g.bindTexture(g.TEXTURE_2D,g.createTexture());
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
    g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
    this.dirty=true;
  }
  reset(atlas:Atlas){this.atlas=atlas;this.dirty=true}
  patch(s:Sprite,pixels:ImageData){
    const gl=this.gl;
    if(gl&&!this.dirty&&!gl.isContextLost())gl.texSubImage2D(gl.TEXTURE_2D,0,s.u,s.v,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  }
  begin(x:number,y:number){
    this.count=0;this.left=x;this.top=y;
    if(this.fallback){this.fallback.clearRect(0,0,this.canvas.width,this.canvas.height);this.fallback.imageSmoothingEnabled=false}
  }
  private copy(c:Ctx,s:Sprite,x:number,y:number,scale:number,a:number,angle:number,flip:number,sy:number,shear:number){
    c.save();c.translate(x,y);const cos=Math.cos(angle),sin=Math.sin(angle);
    c.transform(scale*flip*cos,scale*flip*sin,sy*(shear-sin),sy*cos,0,0);c.globalAlpha=a;
    c.drawImage(this.atlas.surface,s.u,s.v,s.w,s.h,-s.ox,-s.oy,s.w,s.h);
    c.restore();
  }
  draw(s:Sprite,x:number,y:number,scale=1,opacity=1,angle=0,flip=1,sy=scale,shear=0){
    if(opacity<=0)return;
    const dx=round(x-this.left),dy=round(y-this.top);
    if(this.fallback){this.copy(this.fallback,s,dx,dy,scale,opacity,angle,flip,sy,shear);return}
    const data=this.data,i=this.count++*12,cos=Math.cos(angle),sin=Math.sin(angle);
    if(i>=data.length)throw Error('Exceeded visible instance limit');
    data[i]=dx-scale*s.ox*flip*cos+sy*s.oy*(sin-shear);data[i+1]=dy-sy*s.oy*cos-scale*s.ox*flip*sin;
    data[i+2]=s.w*scale*flip;data[i+3]=s.h*sy;
    data[i+4]=s.u;data[i+5]=s.v;data[i+6]=s.w;data[i+7]=s.h;
    data[i+8]=cos;data[i+9]=sin;data[i+10]=opacity;data[i+11]=shear;
  }
  flush(){
    this.canvas.dataset.instances=String(this.count);
    const g=this.gl;if(!g||g.isContextLost())return;
    if(this.dirty){
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.atlas.surface);this.dirty=false;
    }
    const {width,height}=this.canvas;
    g.viewport(0,0,width,height);g.uniform2f(this.viewport!,width,height);
    g.clear(g.COLOR_BUFFER_BIT);
    g.bufferSubData(g.ARRAY_BUFFER,0,this.data,0,this.count*12);
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,this.count);
  }
}

// One CPU atlas, with resident textures on either side of the actor.
// Both textures receive only the changed area for a stump or buggy frame.
export class Batch {
  atlas=new Atlas();
  private back:SpriteLayer;
  private front:SpriteLayer;
  constructor(back:HTMLCanvasElement,front:HTMLCanvasElement){
    this.back=new SpriteLayer(back,this.atlas);
    this.front=new SpriteLayer(front,this.atlas);
  }
  reset(){
    this.atlas=new Atlas();
    this.back.reset(this.atlas);this.front.reset(this.atlas);
  }
  addStump(id:string,paint:(c:Ctx)=>void){
    const cached=this.atlas.entries.get(id);
    if(cached)return cached;
    const s=this.atlas.add(id,48,42,24,33,paint);
    const pixels=this.atlas.c.getImageData(s.u,s.v,s.w,s.h);
    this.back.patch(s,pixels);this.front.patch(s,pixels);
    return s;
  }
  update(s:Sprite,pixels:ImageData){
    this.atlas.c.putImageData(pixels,s.u,s.v);
    this.back.patch(s,pixels);this.front.patch(s,pixels);
  }
  begin(x:number,y:number){this.back.begin(x,y);this.front.begin(x,y)}
  draw(s:Sprite,x:number,y:number,scale=1,opacity=1,angle=0,flip=1,over=false,sy=scale,shear=0){
    (over?this.front:this.back).draw(s,x,y,scale,opacity,angle,flip,sy,shear);
  }
  flush(){this.back.flush();this.front.flush()}
}
