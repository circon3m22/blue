import * as T from 'three'
import {grassPaint} from './south-beach-grass-paint.js'

let uniforms
export function grassPaintUniforms(){
 if(uniforms)return uniforms
 const ready={value:0}
 const texture=typeof document==='undefined'?null:new T.TextureLoader().load(grassPaint,()=>{ready.value=1})
 if(texture){
  // The channels carry scalar stroke coverage, not display RGB.
  texture.colorSpace=T.NoColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=4
 }
 return uniforms={grassPaint:{value:texture},grassPaintReady:ready}
}

export const southGrassGLSL=`
 uniform sampler2D grassPaint;
 uniform float grassPaintReady;

 vec3 southGrassInk(vec3 grass,vec3 soil,vec2 meter,float px,vec2 gx,vec2 gy){
   float crisp=1.-smoothstep(.062,.29,px);
   if(grassPaintReady<.5||crisp<.001)return grass;
   const mat2 frame=mat2(.912,.410,-.410,.912);
   // Gentle two-axis warp breaks repetition without moving with camera/wind.
   vec2 drift=.078*vec2(sin(meter.x*.23+meter.y*.19)+.41*cos(meter.y*.57),
      cos(meter.x*.183-meter.y*.43)+.36*sin(meter.x*.49));
   vec2 uv=frame*meter*.096153846+drift;
   vec3 stroke=textureGrad(grassPaint,uv,frame*gx*.114,frame*gy*.114).rgb;
   // The dark stroke builds a defined core over the warm paper instead of
   // reading as a pale blur after the print filter. Bright tips still take
   // the original painter's #f0fc82; gaps borrow the adjacent soil color.
   float blade=smoothstep(.058,.54,stroke.r);
   vec3 root=mix(grass*.44,vec3(.081,.185,.092),.43);
   vec3 ink=mix(grass,root,blade*.87);
   ink=mix(ink,vec3(.871,.973,.223),stroke.g*.30);
   ink+=vec3(.017,.014,.006)*stroke.g*stroke.g;
   ink=mix(ink,soil,stroke.b*.44);
   return mix(grass,ink,crisp);
 }

 float southGroundGrassMask(vec3 base,vec3 p,float s){
   // Elsewhere sharpen only unambiguously green terrain already in the
   // atlas. The tan trail, rock, dry open sand and water are excluded.
   if(s>=-23.||s<=-47.||p.y<=.78||p.y>=3.9||
      base.g<=base.r+.026||base.g<=base.b+.048)return 0.;
   float green=smoothstep(.026,.135,base.g-base.r)*smoothstep(.048,.172,base.g-base.b);
   float trail=abs(p.x-(1080.+sin((s+21.)*.092)*2.6));
   float dry=smoothstep(-47.,-40.,s)*(1.-smoothstep(-26.,-23.,s));
   dry*=smoothstep(.78,1.22,p.y)*(1.-smoothstep(3.12,3.9,p.y));
   return .86*green*dry*beachExtent(p.x)*smoothstep(3.35,5.55,trail);
 }
`
