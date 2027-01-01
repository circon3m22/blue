#version 300 es
precision highp float;
uniform sampler2D portrait;
uniform float edge;
out vec4 pixel;

float glow(float d,float width) { return exp(-abs(d)/width); }
float sparkle(vec2 p,float r) {
  p=abs(p)/r;
  float a=sqrt(p.x)+sqrt(p.y);
  return 1.-smoothstep(.91,1.05,a)+.32*glow(length(p),.52);
}

vec3 silk(vec2 p) {
  vec3 c=mix(vec3(.24,.09,.78),vec3(.57,.32,1.),smoothstep(.0,.8,p.y));
  c=mix(c,vec3(.23,.89,1.),smoothstep(.35,1.13,p.x+.32*p.y));
  c+=vec3(.49,.22,.21)*glow(length((p-vec2(.13,.01))*vec2(.8,1.)),.36);
  // Curved, refracting bands around the portrait.
  float d=length((p-vec2(.75,.89))*vec2(.85,1.))-.81;
  c+=vec3(.14,.28,.35)*glow(d,.066)+.45*glow(d,.003);
  c-=vec3(.13,.12,.02)*glow(d+.032,.016);
  float e=length((p-vec2(.03,.07))*vec2(.87,1.))-.69;
  c+=vec3(.38,.56,.58)*glow(e,.036)+.52*glow(e,.002);
  c+=vec3(.17,.48,.5)*glow(e+.06,.032);
  return c;
}

void main(){
  vec2 p=gl_FragCoord.xy/edge;
  p.y=1.-p.y;
  vec3 c=silk(p);
  c+=sparkle(p-vec2(.565,.115),.067);
  c+=sparkle(p-vec2(.644,.065),.022);
  c+=sparkle(p-vec2(.048,.422),.033);
  c+=sparkle(p-vec2(.949,.565),.039);
  // Tilt a single original frame around the eyes.
  vec2 uv=mat2(.995,.09983,-.09983,.995)*(p-vec2(.509,.535))/.947+vec2(.512,.456);
  vec4 dog=texture(portrait,uv);
  if(min(uv.x,uv.y)<0. || uv.x>1.) dog.a=0.;
  float halo=0.,rim=0.;
  for(int i=0;i<24;i++){
    float a=6.2831853*(float(i)/24.);
    vec2 v=vec2(cos(a),sin(a));
    vec2 q=uv+.038*v;
    if(min(q.x,q.y)>0. && q.x<1.) halo+=texture(portrait,q).a/24.;
    q=uv+.007*v;
    if(min(q.x,q.y)>0. && q.x<1.) rim+=texture(portrait,q).a/24.;
  }
  if(uv.y<-.01) { halo=0.; rim=0.; }
  vec3 light=mix(vec3(1.,.79,.98),vec3(.57,1.,1.),p.x);
  c+=light*(halo*.48+rim*1.1);
  vec3 fur=(dog.rgb-.5)*1.045+.5;
  fur+=light*(1.-halo)*.45;
  c=mix(c,fur,dog.a);
  // Small reflected facets at the edges of the glass.
  float side=min(p.x,1.-p.x);
  c+=.16*glow(side,.012)+.23*glow(p.y,.018);
  pixel=vec4(c,1.);
}
