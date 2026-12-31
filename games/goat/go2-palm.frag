#version 300 es
precision highp float;
out vec4 color;

vec3 rgb(int c) {
    return vec3(c>>16, (c>>8)&255, c&255)/255.;
}

// Local coordinates follow the curved midrib, from stem to pointed tip.
vec3 frond(vec3 sky, vec2 p, vec2 tip, float bend, float width, float layer) {
    float len=length(tip);
    vec2 axis=tip/len;
    float t=dot(axis,p)/len;
    if(t<0. || t>=1.)return sky;
    float y=dot(vec2(-axis.y,axis.x),p)+4.*bend*t*(1.-t);
    float span=width*(.32+.92*sin(3.14159*pow(t,.83)))*(1.-t*t);
    float v=abs(y)/max(span,.01);
    if(v>1.)return sky;
    // Uneven cuts between leaflets, with reflected light on one edge.
    float vein=t*len/6.-abs(y)*.19+(y<0.?.42:0.);
    float cut=fract(vein);
    float gap=.18+.49*(.5+.5*sin(floor(vein)*7.42));
    if(cut<.13 && v>gap)return sky;
    float lit=step(0.,-y*axis.x);
    float light=.18+.32*lit+.12*step(.54,cut);
    if(v<.068 || (v>.88&&lit>.5))light=.93;
    vec3 purple=mix(rgb(0x1b1039),rgb(0x694294),light);
    vec3 plum=mix(rgb(0x301338),rgb(0xac426f),light);
    float sunset=smoothstep(42.,123.,128.-gl_FragCoord.y);
    return mix(sky,mix(purple,plum,sunset),layer);
}

vec3 crown(vec3 sky,vec2 p,float layer) {
    if(p.y>0. && abs(p.x-.18*p.y-.002*p.y*p.y)<1.9+.038*p.y)
        sky=mix(sky,rgb(0x211337),layer);
    sky=frond(sky,p,vec2(-36.,-24.),11.,8.,layer);
    sky=frond(sky,p,vec2(-57.,18.),17.,9.,layer);
    sky=frond(sky,p,vec2(-21.,47.),11.,10.,layer);
    sky=frond(sky,p,vec2(36.,-33.),11.,8.,layer);
    sky=frond(sky,p,vec2(64.,2.),15.,10.,layer);
    sky=frond(sky,p,vec2(50.,34.),15.,9.,layer);
    sky=frond(sky,p,vec2(14.,55.),11.,9.,layer);
    return sky;
}

void main() {
    vec2 p=vec2(gl_FragCoord.x,128.-gl_FragCoord.y);
    float checker=mod(floor(p.x)+floor(p.y),2.);
    float halo=length((p-vec2(62.,76.))*vec2(.76,1.))/86.;
    float level=floor(clamp(1.-halo,0.,1.)*30.+checker*.6)/30.;
    vec3 sky=mix(rgb(0x201543),rgb(0x824891),smoothstep(.0,.56,level));
    sky=mix(sky,rgb(0xed718a),smoothstep(.45,1.,level));
    sky=crown(sky,(p-vec2(75.,103.))/.67,.32);
    sky=crown(sky,(p-vec2(116.,38.))*vec2(-1.,1.)/.98,.81);
    sky=crown(sky,(p-vec2(9.,23.))/1.12,.88);
    sky=crown(sky,(p-vec2(3.,112.))/.96,.92);
    sky=crown(sky,(p-vec2(116.,127.))*vec2(-1.,1.)/1.26,.95);
    float vignette=smoothstep(49.,88.,length(p-64.));
    sky*=1.-.26*vignette;
    color=vec4(sky,1.);
}
