import type {CameraRect} from './dungeon-navigation';
import {setSvgAttribute} from './svg-attribute.ts';

type Bounds={left:number;top:number;right:number;bottom:number;width:number;height:number};
type Geometry={w:number;h:number;clip:string;pixels:number};

const MAX_TRANSLATION=88;
const CLIP_APRON=MAX_TRANSLATION+12;
// This extra viewport layer must never reserve a map-sized backing surface.
const MAX_DEVICE_PIXELS=6_000_000;

export function cameraPlaneGeometry(scene:Bounds,layout:Bounds,dpr:number):Geometry{
 const t=Math.ceil(Math.max(0,scene.top-layout.top)+CLIP_APRON);
 const r=Math.ceil(Math.max(0,layout.right-scene.right)+CLIP_APRON);
 const b=Math.ceil(Math.max(0,layout.bottom-scene.bottom)+CLIP_APRON);
 const l=Math.ceil(Math.max(0,scene.left-layout.left)+CLIP_APRON);
 const resolution=Number.isFinite(dpr)?Math.max(1,dpr):1;
 return {w:scene.width,h:scene.height,clip:`inset(-${t}px -${r}px -${b}px -${l}px)`,
  pixels:Math.ceil((scene.width+l+r)*resolution)*Math.ceil((scene.height+t+b)*resolution)};
}

export function cameraPlaneShift(anchor:CameraRect,camera:CameraRect,width:number,height:number){
 const scale=Math.min(width/camera.w,height/camera.h);
 const x=(anchor.x-camera.x)*scale,y=(anchor.y-camera.y)*scale;
 return {x,y,rebase:anchor.w!==camera.w||anchor.h!==camera.h||Math.max(Math.abs(x),Math.abs(y))>MAX_TRANSLATION};
}

/** Separate static SVG only. The live renderer, aim, GPU ground measurement
 * and control geometry never see this element's compositor transform. */
export class DungeonCameraPlane{
 private geometry:Geometry|null=null;
 private anchor:CameraRect|null=null;
 private accelerated=false;
 private logical='';
 private supported:boolean;
 private plane:SVGSVGElement;
 constructor(plane:SVGSVGElement){
  this.plane=plane;
  this.supported=plane.ownerDocument.defaultView?.CSS?.supports('clip-path','inset(-2px)')??false;
 }
 resize(scene:Bounds,layout:Bounds){
  this.geometry=cameraPlaneGeometry(scene,layout,this.plane.ownerDocument.defaultView?.devicePixelRatio??1);
  this.anchor=null; // Establish a fresh camera anchor in the resize paint.
  if(this.accelerated)this.plane.style.clipPath=this.geometry.clip;
 }
 get canComposite(){
  const g=this.geometry;
  return this.supported&&g!==null&&g.w>0&&g.h>0&&g.pixels<=MAX_DEVICE_PIXELS;
 }
 paint(camera:CameraRect){
  const c={x:Number(camera.x.toFixed(2)),y:Number(camera.y.toFixed(2)),w:camera.w,h:Number(camera.h.toFixed(2))};
  const logical=`${camera.x.toFixed(2)} ${camera.y.toFixed(2)} ${camera.w} ${camera.h.toFixed(2)}`;
  this.logical=logical;
  const g=this.geometry;
  if(!g||!this.canComposite){
   this.reset();
   return;
  }
  if(!this.accelerated){
   this.accelerated=true;this.plane.style.willChange='transform';this.plane.style.clipPath=g.clip;
  }
  const motion=this.anchor?cameraPlaneShift(this.anchor,c,g.w,g.h):null;
  if(!motion||motion.rebase){
   this.anchor=c;setSvgAttribute(this.plane,'viewBox',logical);
   this.plane.style.transform='translate3d(0,0,0)';
   return;
  }
  const transform=`translate3d(${motion.x}px, ${motion.y}px, 0px)`;
  if(this.plane.style.transform!==transform)this.plane.style.transform=transform;
 }
 reset(){
  if(this.accelerated){
   this.accelerated=false;this.plane.style.willChange='';this.plane.style.clipPath='';this.plane.style.transform='';
  }
  this.anchor=null;
  if(this.logical)setSvgAttribute(this.plane,'viewBox',this.logical);
 }
}
