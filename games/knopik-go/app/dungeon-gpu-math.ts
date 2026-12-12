export type GroundRect={x:number;y:number;w:number;h:number};
/** One bounded texture; no full-world framebuffer per frame. */
export function groundTextureSize(w:number,h:number,maxSize:number){
 const scale=Math.min(1,maxSize/w,maxSize/h,Math.sqrt(6_000_000/(w*h)));
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale))};
}
/** xMidYMid meet, including the extra world visible in letterbox margins. */
export function groundClipRect(world:GroundRect,camera:GroundRect,width:number,height:number){
 const scale=Math.min(width/camera.w,height/camera.h),ox=(width-camera.w*scale)/2,oy=(height-camera.h*scale)/2;
 return [2*((world.x-camera.x)*scale+ox)/width-1,1-2*((world.y-camera.y)*scale+oy)/height,2*world.w*scale/width,-2*world.h*scale/height] as const;
}
