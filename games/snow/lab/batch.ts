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
layout(location=2) in vec3 turn;
uniform vec2 viewport;
out vec2 uv;
out float opacity;
void main(){
  vec2 q=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vec2 p=rect.xy+mat2(turn.x,turn.y,-turn.y,turn.x)*(rect.zw*q);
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

// World sprites share a texture, a strip and one instanced draw per frame.
// Only the small area where a sprite can cover the SVG gets a foreground pass.
export class Batch {
  private gl:WebGL2RenderingContext|null;
  private fallback?:Ctx;
  private buffer?:WebGLBuffer;
  private viewport?:WebGLUniformLocation|null;
  private data=new Float32Array(11*16384);
  private count=0;
  private dirty=true;
  private left=0;private top=0;
  private ax=0;private ay=0;
  atlas=new Atlas();
  constructor(private canvas:HTMLCanvasElement,private front:Ctx){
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
      g.enableVertexAttribArray(i);g.vertexAttribPointer(i,i===2?3:4,g.FLOAT,false,44,i*16);g.vertexAttribDivisor(i,1);
    }
    g.bindTexture(g.TEXTURE_2D,g.createTexture());
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
    g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
    this.dirty=true;
  }
  reset(){this.atlas=new Atlas();this.dirty=true}
  begin(x:number,y:number,ax:number,ay:number){
    this.count=0;this.left=x;this.top=y;this.ax=ax;this.ay=ay;
    if(this.fallback){this.fallback.clearRect(0,0,this.canvas.width,this.canvas.height);this.fallback.imageSmoothingEnabled=false}
  }
  private copy(c:Ctx,s:Sprite,x:number,y:number,scale:number,a:number,angle:number,flip:number){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale*flip,scale);c.globalAlpha=a;
    c.drawImage(this.atlas.surface,s.u,s.v,s.w,s.h,-s.ox,-s.oy,s.w,s.h);
    c.restore();
  }
  draw(s:Sprite,x:number,y:number,scale=1,opacity=1,angle=0,flip=1,over=false){
    if(opacity<=0)return;
    const dx=round(x-this.left),dy=round(y-this.top);
    if(over&&Math.abs(x-this.ax)<s.w*scale+32&&Math.abs(y-this.ay)<s.h*scale+95){
      // A sprite in front of the actor belongs to exactly one layer.
      this.copy(this.front,s,x,y,scale,opacity,angle,flip);return;
    }
    if(this.fallback){this.copy(this.fallback,s,dx,dy,scale,opacity,angle,flip);return}
    const data=this.data,i=this.count++*11,cos=Math.cos(angle),sin=Math.sin(angle);
    if(i>=data.length)throw Error('Exceeded visible instance limit');
    data[i]=dx-scale*(s.ox*flip*cos-s.oy*sin);data[i+1]=dy-scale*(s.oy*cos+s.ox*flip*sin);
    data[i+2]=s.w*scale*flip;data[i+3]=s.h*scale;
    data[i+4]=s.u;data[i+5]=s.v;data[i+6]=s.w;data[i+7]=s.h;
    data[i+8]=cos;data[i+9]=sin;data[i+10]=opacity;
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
    g.bufferSubData(g.ARRAY_BUFFER,0,this.data,0,this.count*11);
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,this.count);
  }
}
