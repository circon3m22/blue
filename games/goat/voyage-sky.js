import * as T from 'three'
// The sky follows camera translation but never its rotation. The silhouette
// lives at infinity, behind the actual trees, cranes and lighthouse.
export function sky(scene){
 const uniforms={chapter:{value:0},time:{value:0},flash:{value:0}}
 const mesh=new T.Mesh(new T.SphereGeometry(110,40,22),new T.ShaderMaterial({
  uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:`
    varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec3 ray;
   uniform float chapter,time,flash;
   float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float noise(vec2 p){
     vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
   }
   float cloud(vec2 p){return .57*noise(p)+.28*noise(p*2.6)+.15*noise(p*6.8);}
   void main(){
     vec3 d=normalize(ray);
     bool night=chapter==1.,storm=chapter==3.,beach=chapter==4.;
     vec3 zenith=night?vec3(.012,.017,.088):storm?vec3(.017,.027,.093):beach?vec3(.035,.356,.76):vec3(.135,.19,.53);
     vec3 horizon=night?vec3(.2,.26,.56):storm?vec3(.32,.43,.58):beach?vec3(.97,.89,.58):vec3(1.,.51,.258);
     vec3 col=mix(horizon,zenith,smoothstep(-.08,.57,d.y));
     float az=atan(d.x,d.z);
     vec2 p=vec2(az*3.,d.y*9.);
     if(night){
       vec2 grid=p*26.;
       float star=hash(floor(grid));
       col+=vec3(.76,.87,1.)*step(.986,star)*(1.-smoothstep(.01,.26,length(fract(grid)-.5)));
       float a=d.y-.32-.12*sin(az*4.+time*.27)-.047*sin(az*13.);
       col+=vec3(.08,.61,.46)*exp(-abs(a)*12.)*(.44+.56*noise(vec2(az*90.+time,a*3.)));
     }
     float n=cloud(p+vec2(time*.061,0.));
     col=mix(col,storm?vec3(.07,.105,.18):night?vec3(.084,.102,.218):beach?vec3(1.,.97,.91):vec3(.93,.57,.53),smoothstep(.47,.67,n)*.8);
     vec3 sun=normalize(vec3(-.69,.195,chapter<1.?1.:-1.));
     float dist=length(d-sun);
     if(!storm)col+=vec3(1.,.74,.34)*(.44*exp(-dist*5.)+.95*(1.-smoothstep(.068,.073,dist)))*(night?.26:1.);
     for(int i=0;i<3;i++){
       float k=float(i);
       float h=(cloud(vec2(az*7.+k,17.*k))-.32)*(.76-.13*k)-.042*k;
       if(chapter>=3.)h=h*.21-.045;
       vec3 rock=mix(horizon,zenith,.45+.205*k);
       if(chapter<3.&&d.y>h*.59+.075*noise(p*10.))rock=mix(rock,vec3(.86,.85,.98),night?.18:.55);
       if(d.y<h)col=rock;
     }
     gl_FragColor=vec4(col+flash*vec3(.6,.68,1.),1.);
   }`
 }))
 mesh.frustumCulled=false;mesh.renderOrder=10;scene.add(mesh)
 return (cam,chapter,t,flash)=>{
   mesh.position.copy(cam.position)
   uniforms.time.value=t;uniforms.chapter.value=chapter;uniforms.flash.value=flash
 }
}
