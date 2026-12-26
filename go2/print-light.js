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

// Island-only extension. Keep the prologue's print palette independent.
const go2Lens=`
 uniform sampler2D canopyAtlas;
 uniform vec4 islandGrid;
 uniform bool cinematic,oversample;
 // Use the terrain light map for an orthographic as well as a perspective
 // view. Alpha encodes crown height, blue carries transmission to the floor.
 vec3 canopyLight(vec3 rgb,vec3 world, float eye){
   if(eye>118.||world.y<.24||world.y>78.||dayPhase.z>.96||weather.w>.95)return rgb;
   vec2 atlas=(world.xz-islandGrid.xy)*islandGrid.zw;
   float gap=texture2D(canopyAtlas,atlas).b;
   if(gap>.995&&biome.x<.18)return rgb;
   vec4 nearHit=inverseView*vec4(v*2.-1.,-1.,1.);
   vec3 toViewer=normalize(nearHit.xyz/nearHit.w-world);
   if(toViewer.y<-.01)return rgb;
   float rays=0.;
   int taps=cinematic?8:4;
   float span=min(eye*.84,12.)/float(taps);
   for(int i=0;i<8;i++){
     if(i>=taps)break;
     vec3 q=world+toViewer*(float(i)+.5)*span;
     vec2 foot=q.xz-sunAxis.xz*(q.y-world.y)*.87;
     vec4 cover=texture2D(canopyAtlas,(foot-islandGrid.xy)*islandGrid.zw);
     float under=smoothstep(.0,2.4,(1.-cover.a)*180.-q.y);
     float slits=sin(dot(foot,vec2(2.26,.84))+.49*sin(foot.y*2.+islandClock))+
         .58*sin(foot.y*4.11+foot.x*.91-.47*islandClock);
     float opening=smoothstep(.43,.91,cover.b+.21*slits);
     rays+=opening*under*cover.r;
   }
   vec3 gold=mix(vec3(.067,.064,.03),vec3(.11,.062,.024),dayPhase.y);
   return rgb+gold*(1.-weather.w)*dayPhase.x*(rays/float(taps))*(1.-smoothstep(48.,118.,eye));
 }
 // Area samples are only taken at pixel boundaries in the full-size profile.
 vec3 resolveEdges(vec3 col){
   if(oversample){
     vec2 p=px*.25;
     return .25*(texture2D(img,v+p).rgb+texture2D(img,v-p).rgb+
       texture2D(img,v+vec2(-p.x,p.y)).rgb+texture2D(img,v+vec2(p.x,-p.y)).rgb);
   }
   vec2 d=vec2(px.x,0.),e=vec2(0.,px.y);
   vec3 N=texture2D(img,v+e).rgb,S=texture2D(img,v-e).rgb;
   vec3 E=texture2D(img,v+d).rgb,W=texture2D(img,v-d).rgb;
   vec3 Y=vec3(.24,.67,.09);
   float hor=abs(dot(E-W,Y)),vert=abs(dot(N-S,Y));
   float edge=smoothstep(.06,.29,max(hor,vert));
   vec3 adjacent=hor>vert?N+S:E+W;
   return mix(col,adjacent*.5,.34*edge);
 }
 vec3 film(vec3 rgb){
   vec3 c=max(rgb,vec3(0.));
   float luminance=dot(c,vec3(.231,.703,.066));
   c*=1.025+.08*weather.w-.061*biome.w;
   // Hue-preserving shoulder instead of clipping the sun, spray and snow.
   float peak=max(c.x,max(c.y,c.z));
   float over=max(0.,peak-.68);
   c*=(min(.68,peak)+over/(1.+over*3.125))/max(peak,.00001);
   float bleach=smoothstep(.71,1.96,luminance);
   return mix(c,vec3(dot(c,vec3(.231,.703,.066))),bleach*.16);
 }`
