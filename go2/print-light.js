// Shared by the island, the winter route and the voyage. Values coming from
// the scene target are linear. Only the final ink pass uses display colours.
globalThis.kordaPrint = `
 uniform vec3 lightUV;
 uniform float inkStrength;
 float bayer2(vec2 cell){
   vec2 p=mod(cell,2.);
   return 2.*p.x+3.*p.y-4.*p.x*p.y;
 }
 float ordered(vec2 cell){
   return (4.*bayer2(cell)+bayer2(floor(cell*.5))+.5)/16.-.5;
 }
 // Reject points on the opposite side of a depth break. The nearer samples
 // preserve contact under paws, the outer ring catches walls and tree trunks.
 float horizonShade(vec2 dir,float center){
   float dz=center-linearDepth(texture2D(depth,v+dir*px).r);
   return smoothstep(.036,.4,dz)*(1.-smoothstep(.65,2.4,dz));
 }
 vec3 bounce(vec3 rgb,float zEye,float cavitySum,bool hero){
   float fade=1.-smoothstep(42.,86.,zEye);
   if(fade<=0.)return rgb;
   vec2 span=vec2(ortho?5.:clamp(54./max(1.,zEye),2.,7.),0.);
   float occlusion=horizonShade(span,zEye)+horizonShade(-span,zEye)
                  +horizonShade(span.yx,zEye)+horizonShade(-span.yx,zEye);
   float shade=clamp(.19*cavitySum+.092*occlusion,0.,.75)*fade*(hero?.56:1.);
   // Retain blue skylight in the penumbra, and a little warm ground bounce.
   return rgb*(1.-vec3(.69,.66,.47)*shade)+vec3(.017,.009,.006)*shade;
 }
 // Sample the occluded sun along the projected light ray, in pixel units.
 // Leaves and the horizon block the scattering. No temporal jitter.
 vec3 sunVeil(float zEye){
   vec2 ray=lightUV.xy-v;
   float strength=lightUV.z*(1.-smoothstep(.18,.84,length(ray)));
   if(strength<=.001)return vec3(0.);
   float flux=0.;
   for(int i=1;i<=7;i++){
     vec2 st=v+ray*(float(i)*.089);
     float distanceToSky=linearDepth(texture2D(depth,st).r);
     flux+=smoothstep(42.,115.,distanceToSky)*smoothstep(.48,.93,texture2D(img,st).r);
   }
   return vec3(.024,.012,.0045)*flux*strength*smoothstep(2.,22.,zEye);
 }
 vec3 plate(vec3 rgb,bool hero,float zEye){
   float tone=dot(rgb,vec3(.25,.65,.10));
   float mid=smoothstep(.04,.44,tone)*(1.-smoothstep(.75,1.,tone));
   rgb=mix(vec3(tone),rgb,1.+mid*(hero?.07:.19));
   rgb+=vec3(-.013,-.009,.025)*(1.-smoothstep(.04,.49,tone));
   rgb+=vec3(.019,.011,-.014)*smoothstep(.5,.91,tone);
   float grain=ordered(floor(v/px));
   float ink=hero?.25:inkStrength;
   // Quantise brightness separately so pale sky and snow retain their hue.
   float steps=mix(38.,19.,ink);
   float band=floor(tone*steps+.5+grain*.92)/steps-tone;
   return clamp(rgb+band*ink,0.,1.);
 }
`
