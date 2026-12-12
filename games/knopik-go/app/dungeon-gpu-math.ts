export type GroundRect={x:number;y:number;w:number;h:number};
/** One bounded texture; no full-world framebuffer per frame. */
export function groundTextureSize(w:number,h:number,maxSize:number){
 const scale=Math.min(1,maxSize/w,maxSize/h,Math.sqrt(6_000_000/(w*h)));
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale))};
}
/** xMidYMid meet, including the extra world visible in letterbox margins. */
export function groundClipRect(world:GroundRect,camera:GroundRect,width:number,height:number,viewport:GroundRect={x:0,y:0,w:width,h:height}){
 const scale=Math.min(viewport.w/camera.w,viewport.h/camera.h),ox=viewport.x+(viewport.w-camera.w*scale)/2,oy=viewport.y+(viewport.h-camera.h*scale)/2;
 return [2*((world.x-camera.x)*scale+ox)/width-1,1-2*((world.y-camera.y)*scale+oy)/height,2*world.w*scale/width,-2*world.h*scale/height] as const;
}
/** SVG can overflow its measured viewport into the reserved HUD/controller
 * rows. Keep the same camera but cover their union with the GPU surface. */
export function groundSurface(viewport:GroundRect,layout:GroundRect){
 const x=Math.min(viewport.x,layout.x),y=Math.min(viewport.y,layout.y);
 return {x,y,w:Math.max(viewport.x+viewport.w,layout.x+layout.w)-x,h:Math.max(viewport.y+viewport.h,layout.y+layout.h)-y};
}
