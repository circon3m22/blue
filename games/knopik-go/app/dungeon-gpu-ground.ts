import type {AdventureLevel} from './adventure-levels';
import {ADVENTURE_DEPTH} from './adventure-projection';
import {groundClipRect,groundTextureSize,groundSurface,type GroundRect} from './dungeon-gpu-math';
const NS='http://www.w3.org/2000/svg';
const VERTEX='attribute vec2 p;uniform vec4 rect;varying vec2 uv;void main(){uv=p;gl_Position=vec4(rect.xy+p*rect.zw,0.0,1.0);}';
const FRAGMENT='precision mediump float;uniform sampler2D ground;varying vec2 uv;void main(){gl_FragColor=texture2D(ground,uv);}';
function shader(gl:WebGLRenderingContext,type:number,source:string){
 const s=gl.createShader(type);if(!s)throw Error('ground shader allocation');
 gl.shaderSource(s,source);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('ground shader compile');}return s;
}
/** Hybrid renderer: bake only immutable ground artwork, leave actors and
 * mutable gameplay SVG in their original depth order. The original ground
 * remains available until the first GPU frame succeeds, including context loss. */
export class DungeonGpuGround{
 private canvas:HTMLCanvasElement;
 private gl:WebGLRenderingContext|null=null;
 private program:WebGLProgram|null=null;
 private buffer:WebGLBuffer|null=null;
 private texture:WebGLTexture|null=null;
 private rect:WebGLUniformLocation|null=null;
 private ready=false;
 private closed=false;
 private url:string|null=null;
 private image:HTMLImageElement|null=null;
 private last='';
 private world:GroundRect;
 private surface:GroundRect|null=null;
 private viewport:GroundRect|null=null;
 private observer:ResizeObserver|null=null;
 static create(svg:SVGSVGElement,level:AdventureLevel,source=svg){
  if(typeof window==='undefined'||typeof SVGSVGElement==='undefined'||!(svg instanceof SVGSVGElement)||!svg.parentElement||source.parentElement!==svg.parentElement||!source.querySelector('[data-dungeon-gpu-ground]'))return null;
  let result:DungeonGpuGround|null=null;
  try{result=new DungeonGpuGround(svg,source,level);result.init();return result;}catch{result?.dispose();return null;}
 }
 private constructor(private svg:SVGSVGElement,private source:SVGSVGElement,level:AdventureLevel){
  this.canvas=svg.ownerDocument.createElement('canvas');
  this.canvas.className='dungeon-gpu-ground';this.canvas.hidden=true;this.canvas.setAttribute('aria-hidden','true');
  this.world={x:level.bounds.x,y:0,w:level.bounds.w,h:level.height*ADVENTURE_DEPTH};
 }
 private lost=(event:Event)=>{event.preventDefault();this.dispose();};
 private init(){
  const gl=this.canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('no WebGL');this.gl=gl;
  const vs=shader(gl,gl.VERTEX_SHADER,VERTEX),fs=shader(gl,gl.FRAGMENT_SHADER,FRAGMENT);
  const program=gl.createProgram();if(!program){gl.deleteShader(vs);gl.deleteShader(fs);throw Error('ground program allocation');}
  this.program=program;gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('ground program link');
  gl.useProgram(program);
  this.buffer=gl.createBuffer();if(!this.buffer)throw Error('ground buffer allocation');
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  const p=gl.getAttribLocation(program,'p');if(p<0)throw Error('ground position');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
  this.rect=gl.getUniformLocation(program,'rect');
  this.texture=gl.createTexture();if(!this.texture)throw Error('ground texture allocation');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program,'ground'),0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,1);
  gl.clearColor(0,0,0,0);
  this.canvas.addEventListener('webglcontextlost',this.lost);
  this.svg.parentElement!.insertBefore(this.canvas,this.source);
  this.measure();
  if(typeof ResizeObserver!=='undefined'){
   this.observer=new ResizeObserver(()=>this.measure());this.observer.observe(this.svg);this.observer.observe(this.svg.parentElement!);
   const layout=this.svg.closest('.adventure-layout');if(layout)this.observer.observe(layout);
  }
  const doc=this.svg.ownerDocument,root=doc.createElementNS(NS,'svg');
  const {x,y,w,h}=this.world,size=groundTextureSize(w,h,Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)));
  root.setAttribute('width',String(size.width));root.setAttribute('height',String(size.height));root.setAttribute('viewBox',`${x} ${y} ${w} ${h}`);
  root.setAttribute('preserveAspectRatio','none');root.setAttribute('shape-rendering','crispEdges');
  const defs=this.source.querySelector('[data-level-scenery] > defs');if(defs)root.appendChild(defs.cloneNode(true));
  const group=doc.createElementNS(NS,'g');group.setAttribute('transform',`scale(1 ${ADVENTURE_DEPTH})`);
  for(const node of Array.from(this.source.querySelectorAll('[data-dungeon-gpu-ground],[data-dungeon-gpu-decor]'))){
   const clone=node.cloneNode(true) as Element;
   for(const n of Array.from(clone.querySelectorAll('[data-dungeon-floor],[data-dungeon-room-wall],[data-dungeon-passage-wall],[data-room-detail]')))n.removeAttribute('display');
   group.appendChild(clone);
  }
  root.appendChild(group);
  this.url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)],{type:'image/svg+xml;charset=utf-8'}));
  const image=new Image();this.image=image;
  image.onload=()=>{
   if(this.closed)return;
   try{gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    if(gl.getError()!==gl.NO_ERROR)throw Error('ground texture upload');this.ready=true;
   }catch{this.dispose();}finally{this.releaseImage();}
  };
  image.onerror=()=>this.dispose();image.src=this.url;
 }
 private measure(){
  if(this.closed||!this.svg.parentElement)return;
  const parent=this.svg.parentElement.getBoundingClientRect(),scene=this.svg.getBoundingClientRect(),layout=(this.svg.closest('.adventure-layout')??this.svg.parentElement).getBoundingClientRect();
  if(scene.width<=0||scene.height<=0)return;
  const view={x:scene.left-parent.left,y:scene.top-parent.top,w:scene.width,h:scene.height};
  const surface=groundSurface(view,{x:layout.left-parent.left,y:layout.top-parent.top,w:layout.width,h:layout.height});
  this.surface=surface;this.viewport={x:view.x-surface.x,y:view.y-surface.y,w:view.w,h:view.h};
  Object.assign(this.canvas.style,{left:surface.x+'px',top:surface.y+'px',width:surface.w+'px',height:surface.h+'px'});
 }
 private releaseImage(){if(this.image){this.image.onload=null;this.image.onerror=null;this.image=null;}if(this.url){URL.revokeObjectURL(this.url);this.url=null;}}
 paint(camera:GroundRect,width:number,height:number){
  const gl=this.gl;if(this.closed||!this.ready||!gl||width<=0||height<=0)return;
  // Match the exact two-decimal SVG camera, at a bounded mobile framebuffer size.
  const box={x:Number(camera.x.toFixed(2)),y:Number(camera.y.toFixed(2)),w:camera.w,h:Number(camera.h.toFixed(2))};
  const surface=this.surface??{x:0,y:0,w:width,h:height},viewport=this.viewport??{x:0,y:0,w:width,h:height};
  const dpr=Math.min(1.5,window.devicePixelRatio||1),scale=Math.min(dpr,Math.sqrt(2_000_000/(surface.w*surface.h)));
  const w=Math.max(1,Math.round(surface.w*scale)),h=Math.max(1,Math.round(surface.h*scale));
  const key=[box.x,box.y,box.w,box.h,surface.x,surface.y,surface.w,surface.h,viewport.x,viewport.y,viewport.w,viewport.h,w,h].join('/');if(key===this.last)return;
  try{
   if(gl.isContextLost())throw Error('ground context lost');
   // Resize the buffer only when its dimensions change. Camera movement
   // changes the clip uniform, not the viewport or the root SVG's mode.
   const resize=this.canvas.width!==w||this.canvas.height!==h;
   if(this.canvas.width!==w)this.canvas.width=w;
   if(this.canvas.height!==h)this.canvas.height=h;
   if(resize||!this.last)gl.viewport(0,0,w,h);
   gl.clear(gl.COLOR_BUFFER_BIT);
   gl.uniform4f(this.rect,...groundClipRect(this.world,box,surface.w,surface.h,viewport));
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   if(!this.last){
    if(gl.getError()!==gl.NO_ERROR)throw Error('ground paint');
    this.canvas.hidden=false;this.svg.setAttribute('data-dungeon-gpu','ready');
    if(this.source!==this.svg)this.source.setAttribute('data-dungeon-gpu','ready');
   }
   this.last=key;
  }catch{this.dispose();}
 }
 dispose(){
  if(this.closed)return;this.closed=true;this.ready=false;
  this.observer?.disconnect();this.observer=null;
  this.releaseImage();this.svg.removeAttribute('data-dungeon-gpu');
  if(this.source!==this.svg)this.source.removeAttribute('data-dungeon-gpu');
  this.canvas.removeEventListener('webglcontextlost',this.lost);this.canvas.remove();
  const gl=this.gl;if(gl){gl.deleteTexture(this.texture);gl.deleteBuffer(this.buffer);gl.deleteProgram(this.program);}
  this.gl=null;
 }
}
