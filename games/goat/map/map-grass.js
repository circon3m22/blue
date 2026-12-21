import * as T from 'three'
import {mapGrassPaint} from './map-grass-paint.js'

let uniforms
export function mapGrassUniforms(){
 if(uniforms)return uniforms
 const ready={value:0}
 const texture=typeof document==='undefined'?null:new T.TextureLoader().load(mapGrassPaint,()=>{ready.value=1})
 if(texture){
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=4
 }
 return uniforms={mapGrassPaint:{value:texture},mapGrassReady:ready}
}

const smooth=n=>{const f=Math.min(1,Math.max(0,n));return f*f*(3-2*f)}
// Stored in the terrain atlas's otherwise unused alpha, not another map
// sample. Hard exclusions stop colour bleeding into original materials.
export function terrainGrassWeight(r,g,b,h,wet,sand,road,stone,fen,estuary,shore){
 if(h<=.72||wet>.02||sand>.12||road>.23||stone>.57||fen>.58||estuary>.13||
    shore<0||g<r+5||g<b+14)return 0
 return smooth((g-r-5)/25)*smooth((g-b-14)/41)*smooth((h-.72)/1.28)*
  (1-smooth((sand-.018)/.102))*(1-smooth((road-.045)/.185))*
  (1-smooth((stone-.17)/.4))*(1-smooth((fen-.29)/.29))*(1-smooth((estuary-.033)/.097))
}

export const mapGrassGLSL=`
 uniform sampler2D mapGrassPaint;
 uniform float mapGrassReady;

 vec3 worldGrassInk(vec3 base,vec3 soil,vec2 meter,float px,vec2 gx,vec2 gy,float mask){
   if(mapGrassReady<.5||mask<.001||px>=11.)return base;
   // Meadows have 18m pockets and 58m swathes. They remain world-anchored
   // even when the map drops terrain triangles viewed at altitude.
   float pocket=grain(meter*.054+vec2(13.71,26.9));
   float broad=grain(meter*.0173+vec2(7.7,31.2));
   float drift=grain(meter*.116+vec2(31.3,-4.7));
   float macro=1.-smoothstep(3.1,11.,px);
   vec3 tint=vec3(.976,1.017,.949);
   vec3 ink=base*(1.+macro*(broad*.32+pocket*.24+drift*.11));
   ink=mix(ink,ink*tint,macro*smoothstep(-.21,.43,pocket+broad*.57));
   float swatchFade=1.-smoothstep(.75,3.8,px);
   if(swatchFade>.001){
     // Both samples reuse the old 12m grass swatch and its native 4.7cm
     // brush scale. Warped cross-sampling prevents a tiled grid.
     const mat2 a=mat2(.918,.397,-.397,.918);
     const mat2 b=mat2(.615,-.789,.789,.615);
     vec2 warp=vec2(pocket,broad)*.48+vec2(drift,pocket)*.19;
     vec3 meadow=textureGrad(mapGrassPaint,a*meter/12.+warp,a*gx*.112,a*gy*.112).rgb;
     if(px<.92){
       vec3 under=textureGrad(mapGrassPaint,b*meter/16.57-warp*.72+vec2(.638,.167),b*gx*.089,b*gy*.089).rgb;
       meadow=mix(meadow,under,(.42+.45*pocket)*(1.-smoothstep(.44,.92,px)));
     }
     vec3 difference=meadow-vec3(.1832,.5687,.1667);
     // Keep the existing sun/biome pigment; the swatch brings the source's
     // contrasting colour strokes, not a flat replacement of the island.
     vec3 pigment=base*clamp(vec3(1.)+difference*vec3(1.46,1.04,1.58),.62,1.34);
     float light=dot(base,vec3(.2126,.7152,.0722));
     pigment+=difference*vec3(.28,.29,.26)*smoothstep(.064,.35,light);
     ink=mix(ink,max(vec3(.005),pigment*(1.+macro*(broad*.24+pocket*.12))),swatchFade*.79);
   }
   if(px<.27){
     vec2 brush=meter+4.3*vec2(pocket,broad);
     vec3 detail=southGrassInk(ink,soil,brush,px,gx,gy);
     ink=mix(ink,detail,(.53+.24*drift)*(1.-smoothstep(.196,.27,px)));
   }
   return mix(base,max(vec3(0.),ink),mask);
 }
`
