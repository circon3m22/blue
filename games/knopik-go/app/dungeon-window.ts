import type {CameraRect} from "./dungeon-navigation";
import type {LevelRect} from "./dungeon-campaign";
import {ADVENTURE_DEPTH} from "./adventure-projection.ts";

export type SceneBleed={left:number;top:number;right:number;bottom:number};

/** World visible after SVG xMidYMid meet and any visible overflow under HUD
 * and controls. This does not change the viewBox or the input projection. */
export function dungeonVisibleCamera(camera:CameraRect,width:number,height:number,bleed?:SceneBleed):CameraRect{
 const scale=Math.min(width/camera.w,height/camera.h),w=width/scale,h=height/scale;
 return {
  x:camera.x+(camera.w-w)/2-(bleed?.left??0)/scale,
  y:camera.y+(camera.h-h)/2-(bleed?.top??0)/scale,
  w:w+((bleed?.left??0)+(bleed?.right??0))/scale,
  h:h+((bleed?.top??0)+(bleed?.bottom??0))/scale,
 };
}

/** Quantise outwards, never in. */
export class DungeonWindow {
 private left=Infinity;
 private top=Infinity;
 private right=-Infinity;
 private bottom=-Infinity;

 update(camera:CameraRect,aspect=camera.w/camera.h){
   const w=Math.max(camera.w,camera.h*aspect),h=Math.max(camera.h,camera.w/aspect);
   const x=camera.x+(camera.w-w)/2,y=camera.y+(camera.h-h)/2;
   // A 96-unit apron includes raised parts, steam, and warning strokes.
   const left=Math.floor(x/32)*32-96,right=Math.ceil((x+w)/32)*32+96;
   const top=Math.floor(y/32)*32-96,bottom=Math.ceil((y+h)/32)*32+96;
   if(left===this.left&&right===this.right&&top===this.top&&bottom===this.bottom)return false;
   this.left=left;this.right=right;this.top=top;this.bottom=bottom;
   return true;
 }

 intersectsProjectedEffect(x:number,y:number,extent:number){
   return x+extent>=this.left&&x-extent<=this.right&&y+extent>=this.top&&y-extent<=this.bottom;
 }

 intersects(r:LevelRect){
   return r.x<=this.right&&r.x+r.w>=this.left&&r.y*ADVENTURE_DEPTH<=this.bottom&&(r.y+r.h)*ADVENTURE_DEPTH>=this.top;
 }
}
