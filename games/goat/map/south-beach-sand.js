import * as T from 'three'
import {beachPaint} from './south-beach-sand-paint.js'
import {grassPaintUniforms,southGrassGLSL} from './south-beach-grass.js'

let material
export function sandPaintUniforms(){
 if(material)return material
 const ready={value:0}
 const texture=typeof document==='undefined'?null:new T.TextureLoader().load(beachPaint,()=>{ready.value=1})
 if(texture){
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=4
 }
 return material={sandPaint:{value:texture},sandPaintReady:ready,...grassPaintUniforms()}
}

export const southSandGLSL=`
 uniform sampler2D sandPaint;
 uniform float sandPaintReady,coastClock;
 ${southGrassGLSL}

 vec3 southBeachSand(vec3 base,vec3 p,float px,vec2 gx,vec2 gy){
   // The rest of the map still takes the exact original path and atlas.
   if(p.x<=830.||p.x>=1660.||p.z<=2350.||(p.y>=2.55&&(p.y>=3.9||base.g<=base.r+.026)))return base;
   float s=beachMargin(p.xz),cover=beachExtent(p.x);
   vec2 turfMeter=p.xz-vec2(1080.,2540.);
   float atlasGrass=southGroundGrassMask(base,p,s);
   if(atlasGrass>.001){
     vec3 dust=base*vec3(1.09,.98,.85);
     base=mix(base,southGrassInk(base,dust,turfMeter,px,gx,gy),atlasGrass);
   }
   if(p.y>=2.55)return base;
   float dryMask=smoothstep(-56.,-32.,s)*(1.-smoothstep(-2.,4.,s))*(1.-smoothstep(1.48,2.52,p.y));
   float wetMask=smoothstep(-10.,-4.,s)*(1.-smoothstep(45.,85.,s))*(1.-smoothstep(.52,.85,p.y));
   cover*=max(.94*dryMask,wetMask);
   if(cover<.001)return base;

   // Both samples below use the original @4.6875cm/texel paint. The second
   // has a different rotation and world period so the map never repeats a
   // single block. Hardware mipmaps remove grain at small screen footprints.
   vec2 strand=vec2(p.x-1200.,s);
   vec2 painted=strand/18.;
   vec3 sand=vec3(1.,.79,.462);
   if(sandPaintReady>.5){
     vec3 a=texture2D(sandPaint,painted).rgb;
     vec3 b=texture2D(sandPaint,mat2(.781,.624,-.624,.781)*painted*1.173+vec2(.371,.693)).rgb;
     float mixInk=.52+.19*sin(strand.x*.173+sin(strand.y*.47))+.17*sin(strand.y*.39-strand.x*.107);
     sand=mix(a,b,mixInk);
   }
   // Dry strokes bend with the shoreline. Keep only the bands that have
   // display area at the current altitude, including during terrain LOD swaps.
   float little=1.-smoothstep(.07,.34,px),large=1.-smoothstep(1.4,6.1,px);
   float gust=sin(strand.x*.67+sin(s*.59))+.61*sin(s*.87+strand.x*.16);
   float broad=sin(strand.x*.197+s*.32)+.64*cos(strand.x*.263-s*.49);
   float ripple=sin(s*8.15+strand.x*.31+1.6*gust);
   float ridges=sin(s*2.52-strand.x*.34+.94*gust);
   sand*=1.+large*(.026*broad+.018*gust)+little*(.017*ripple+.015*ridges);
   // Match the miniature island's albedo under its sunset/print pass:
   // the exact painter's RGB is retained, but a diffuse surface is not
   // full unlit white. The original slow cloud field adds warm/cool relief.
   vec2 paintedShade=(strand+vec2(120.,22.)+p.y*vec2(.91,-.26)-coastClock*vec2(.32,.08))*vec2(.46,.59);
   float cloud=sin(paintedShade.x*.62+sin(paintedShade.y*.59))
     +.61*sin(paintedShade.y*.81+paintedShade.x*.18)+.21*cos(paintedShade.y*2.-paintedShade.x*1.2);
   float shade=smoothstep(.57,1.58,cloud);
   vec3 albedo=mix(vec3(.976,.86,.625),vec3(.65,.66,.72),shade*.66);
   sand*=mix(albedo,vec3(1.),wetMask*.32);
   sand+=vec3(.018,.004,-.009)*smoothstep(.24,1.3,broad)*large;

   // The paths stay open; only feather the dune shoulders beside the main
   // cottage trail into the original island grass palette. Irregular patches
   // widen and break that edge instead of drawing a straight green lane.
   float bend=1080.+sin((s+21.)*.092)*2.6;
   float flank=abs(p.x-bend);
   float turf=smoothstep(3.2,5.1,flank)*(1.-smoothstep(8.7,12.,flank));
   turf*=smoothstep(-35.,-28.,s)*(1.-smoothstep(-17.,-12.,s));
   if(turf>.001){
     float grow=grain(strand*vec2(.64,.59))+.18*sin(s*.87+strand.x*.62)+.05*gust;
     float gaps=smoothstep(-.30,.16,grow);
     vec3 meadow=mix(vec3(.118,.265,.101),vec3(.402,.506,.139),smoothstep(-.32,.53,grow));
     meadow*=1.-shade*.26;
     meadow*=1.+grain(strand*5.)*.17*little;
     // Keep the existing meadow pigment and mask. Blades sit on top
     // of that blended pigment rather than being diluted by it twice.
     vec3 bare=sand;
     float planted=turf*gaps;
     sand=mix(bare,meadow,planted*.82);
     float paintBand=smoothstep(-35.,-31.,s)*(1.-smoothstep(-26.,-21.,s));
     float visibleInk=paintBand*.89*smoothstep(.096,.245,planted);
     if(visibleInk>.001)sand=mix(sand,southGrassInk(sand,bare,turfMeter,px,gx,gy),visibleInk);
   }


   // Wetness and reflected sun use the prototype's swash, not a second tide
   // or a baked shoreline. Retain the same sand grains underneath the film.
   if(wetMask>.001){
     float wash=beachWave(p.x,s,coastClock,p.y);
     float wet=1.-smoothstep(max(.30,wash),max(.30,wash)+.19,p.y);
     float film=1.-smoothstep(wash,wash+.24,p.y);
     vec4 grains=texture2D(waterDetail,p.xz*.25+p.y*.094);
     vec3 V=waterView(p),R=reflect(-V,vec3(0.,1.,0.));
     float rim=pow(1.-clamp(V.y,0.,1.),3.);
     float path=sunPath(R,normalize(vec3(-.32,.095,1.)),20.);
     vec3 damp=sand*(1.+.14*(grains.a-.5));
     damp*=mix(vec3(1.),vec3(.59,.61,.63),wet);
     damp+=vec3(.24,.114,.065)*film*(.36+rim+path*2.);
     damp+=vec3(.05,.074,.102)*wet*grains.r;
     damp+=vec3(.35,.25,.13)*step(.89,grains.b)*film;
     sand=mix(sand,damp,wetMask);
   }
   return mix(base,sand,cover);
 }
`
