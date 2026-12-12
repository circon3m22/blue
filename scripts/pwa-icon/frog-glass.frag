#version 330
// Orthographic icon camera. z = +/- thickness(x,y) defines a closed glass lens.
uniform sampler2D profile; // R: signed distance to shell, G: half thickness
in vec2 uv;
out vec4 pixel;

vec2 shape(vec2 p){return texture(profile, p + 0.5).rg;}
float heightAt(vec2 p){return shape(p).g;}
float volume(vec3 p){
    vec2 h = shape(p.xy);
    return min(h.x, h.y - abs(p.z));
}
vec3 surfaceNormal(vec2 p, float side){
    const float e = .0027;
    vec2 grad = vec2(heightAt(p + vec2(e, 0)) - heightAt(p - vec2(e, 0)),
                     heightAt(p + vec2(0, e)) - heightAt(p - vec2(0, e))) / (2.*e);
    return normalize(vec3(-grad, side));
}
float fresnel(float cosine, float ior){
    float f = pow((1.-ior)/(1.+ior),2.);
    return f + (1.-f)*pow(1.-clamp(cosine,0.,1.),5.);
}
vec3 boundary(vec3 p, vec3 ray){
    float lo=.0001, hi=.35;
    for(int k=0;k<15;k++){
        float t = (lo+hi)*.5;
        if(volume(p+ray*t)>0.) lo=t; else hi=t;
    }
    return p+ray*((lo+hi)*.5);
}
// Spectral glass: Cauchy's dispersion plus Beer–Lambert absorption.
vec3 studioRay(vec3 v){
    vec3 k=normalize(vec3(-.57,.68,.49));
    vec3 r=normalize(vec3(.81,.02,.57));
    vec3 j=normalize(vec3(.24,-.58,.78));
    return vec3(3.8,2.4,.53)*pow(max(dot(v,k),0.),27.)
         + vec3(3.7,.26,.055)*pow(max(dot(v,r),0.),20.)
         + vec3(.51,.045,2.6)*pow(max(dot(v,j),0.),21.)
         + vec3(.20,.044,.27);
}
float strip(float x,float width){float d=x/width;return exp(-d*d);}
vec3 lightField(vec3 p,vec3 ray){
    if(ray.z>=-.08) return studioRay(ray);
    // Area emitters in the background, seen only through the frog.
    vec2 q = p.xy + ray.xy*clamp((-.45-p.z)/ray.z,0.,2.);
    float a=dot(q,vec2(-.45,.89));
    float b=dot(q,vec2(.90,.43));
    float extent = exp(-dot(q,q)*1.6);
    vec3 color=vec3(.10,.012,.082);
    color+=extent*vec3(2.90,.74,.050)*strip(a-.13+0.28*b*b,.091);
    color+=extent*vec3(3.55,.074,.025)*strip(a+.034+.26*b,.106);
    color+=extent*vec3(.86,.018,.82)*strip(a+.21-.30*b*b,.11);
    color+=extent*vec3(.34,.025,2.65)*strip(a+.33-.13*b,.128);
    color+=extent*vec3(3.0,2.15,.42)*strip(a-.221+.12*b,.054);
    color+=extent*vec3(1.44,.14,.012)*strip(b-.24,.15)*strip(a-.041,.15);
    return color;
}
vec3 transport(vec3 entry, vec3 v, vec3 n, float wavelength, vec3 absorption){
    float ior = 1.50 + .016/(wavelength*wavelength);
    vec3 inside = refract(v,n,1./ior);
    vec3 p = boundary(entry,inside);
    vec3 backNormal=surfaceNormal(p.xy,p.z>0.?1.:-1.);
    vec3 ray = refract(inside,-backNormal,ior);
    float travel=length(p-entry);
    float transmission=1.;
    if(dot(ray,ray)<1e-5){
        vec3 innerReflection=reflect(inside,backNormal);
        vec3 start=p+innerReflection*.0015;
        vec3 bounce=boundary(start,innerReflection);
        if(volume(start)>0.){
            p=bounce;
            travel+=length(p-start);
            backNormal=surfaceNormal(p.xy,p.z>0.?1.:-1.);
            ray=refract(innerReflection,-backNormal,ior);
        }
        if(dot(ray,ray)<1e-5){ray=innerReflection;transmission=.20;}
    }
    float f = fresnel(dot(-v,n),ior);
    return studioRay(reflect(v,n))*f +
           (1.-f)*transmission*lightField(p,ray)*exp(-absorption*travel);
}
void main(){
    vec2 p = uv - .5;
    vec2 s = shape(p);
    if(s.x<=0.){pixel=vec4(0.,0.,0.,1.);return;}
    vec3 n=surfaceNormal(p,1.);
    vec3 entry=vec3(p,s.y);
    vec3 v=vec3(0.,0.,-1.);
    vec3 c=vec3(
       transport(entry,v,n,.65,vec3(.22,.38,.28)).r,
       transport(entry,v,n,.55,vec3(.22,.38,.28)).g,
       transport(entry,v,n,.45,vec3(.22,.38,.28)).b);
    // Upper softbox reflection. Narrow conjugate reflection is carried on both sides.
    vec3 top=normalize(vec3(-.43,.67,.61));
    float glint=pow(max(dot(reflect(v,n),top),0.),78.);
    c += 1.1*vec3(1.,.73,.32)*glint*fresnel(n.z,1.55);
    c=max(c,0.);
    c=1.-exp(-c*.92);
    c=pow(c,vec3(1./2.2));
    pixel=vec4(c,1.);
}
