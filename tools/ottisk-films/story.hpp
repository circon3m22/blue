float iris(float time,float dt=0){
  float s=fract((time+dt)/2.936f);
  return 1-ss(.0f,.024f,s)*ss(.061f,.028f,s);
 }
 float bounce(float u){u=sat(u);return 4*u*(1-u);}
 void intro(){
  float jam=ss(11.9f,15.95f,t),wiggle=gate(t,11.9f,19,.66f);
  float run=ss(3.21f,3.55f,t);
  float spin=-max(0.f,min(t-4.9f,8.34f))*2.38f+wiggle*.116f*sinf(t*30);
  float alarm=jam*(.52f+.48f*sinf(t*23));
  auto jitter=[&](float v){return V(sinf(t*62),cosf(t*37),sinf(t*39))*v;};
  float x=1.89f*sinf((t-8.8f)*3.54f)*(1-ss(11.2f,13.4f,t))-.125f+wiggle*(.147f*sinf(t*26));
  float needle=-2+2.35f*run+jam*1.52f+.092f*sinf(t*23)*run;
  if(t<4.9f||(t>=11.9f&&t<13.6f)||(t>=16.3f&&t<17.45f)){
   float feed=.04f+.28f*ss(3.5f,5,t)+.3f*jam;
   outer(feed,1.3f,run*(.64f+.31f*sinf(9*t)),alarm,needle,.048f*wiggle);
   if(t<3.12f){
    float u=t/3.12f;
    shot({8.61f,7.97f,16.3f},{3.74f,5.81f,11.5f},{0,2.7f,.73f},{.93f,2.56f,.76f},u,.881f,.29f);
   }else if(t<4.9f){
    float u=(t-3.12f)/1.78f;
    shot({3.67f,4.58f,3.37f},{2.17f,4.87f,2.71f},{2.86f,3.53f,1.06f},{2.87f,3.54f,1.032f},ss(0,1,u),1.03f,.59f,.02f-.12f*u);
   }else if(t<13.6f){
    float u=(t-11.9f)/1.7f;
    shot({4.38f,2.94f,5.2f},{3.55f,2.36f,4.09f},{3.1f,2.32f,2.44f},{3.331f,2.31f,2.48f},u,1.16f,.524f,.04f*u);
   }else{
    float u=(t-16.3f)/1.15f;
    shot({-.82f,2.19f,6.17f},{1.31f,2.59f,5.1f},{.15f,2.34f,2.43f},{1.41f,2.34f,2.43f},u,.99f,.77f,-.163f);
    camera.eye=camera.eye+jitter(.026f);
   }
  }else if(t<25.65f){
   float travel=t<7.5f?0:.93f*ss(7.5f,11.9f,t);
   chassis(spin,jam,travel);
   float lift=1.29f+.12f*sinf(6*t)*(1-jam)+.12f*sinf(32*t)*wiggle+.265f*ss(17.5f,19.1f,t);
   float spring=ss(14.55f,15.32f,t);
   float tilt=.07f*sinf(t*33)*wiggle+.21f*spring;
   float t0=t-18.22f;
   float breakT=ss(17.76f,18.42f,t);
   float nx=x+.125f+.33f*sinf(tilt),ny=lift-.33f+.125f*sinf(tilt);
   if(t>=7.5f)carriage(x,lift,tilt,spin,alarm,spring);
   if(t>7.5f&&t<11.9f){
    for(int i=0;i<4;i++){
     float u=fract(t*10+i*.232f);
     egg({x-.375f+.25f*i,ny-u*(ny-.34f),.058f},{.021f,.046f,.021f},i==0?mint:i==1?gold:i==2?ink:red,10);
    }
   }
   if(t>=13.6f){
    camera.alert=alarm;
    particles({.93f,2.25f,-.26f},14.8f,38,EMIT|0xffb232,3.19f);
    float v=max(t-14.79f,0.f);
    if(v<1.38f){
     Pose keep=m;m=m.moved({.59f+v*1.24f,1.86f+v*3.21f-v*v*5, .47f+v*.74f}).ry(v*12);
     disk({},.111f,.072f,iron,6);disk(Z*.04f,.05f,.226f,brass,12);m=keep;
    }
    particles({nx,ny,.06f},17.9f,71,ink,3.54f);
    particles({nx,ny,.06f},18.39f,41,ink,2.75f);
    for(int i=0;i<5;i++){
     float u=(t0+.17f-.162f*i)*1.58f;
     if(u<=0||u>=1)continue;
     float s=i%2?1.f:-1.f;
     auto jet=[&](float f){
      float a=f;
      return V(nx,ny,.06f)+V(s*(2.85f-i*.24f)*a,(1.86f-.23f*i)*a-3.1f*a*a,(.24f+.35f*i)*a);
     };
     float low=max(0.f,u-.24f);
     rope(22,.038f*(1-u)+.005f,ink,[&](float f){return jet(mix(low,u,f));},9,.69f);
     egg(jet(u),ball(.024f+.049f*(1-u)),ink,14);
    }
    // A clinging meniscus gives way, leaving a short thread behind.
    float slow=ss(18.9f,21.14f,t);
    float release=sat((t-21.14f)/1.87f);
    float r=.148f*slow;
    float y=ny-r*(.66f+.56f*slow)-release*release*.54f;
    if(r>.001f&&t<23.01f){
     float pinch=ss(21.54f,21.15f,t);
     if(pinch>0)tube({nx,ny+.013f,.064f},{nx,y,.064f},.052f*pinch,ink,24,.081f*pinch);
     egg({nx,y,.064f},{r,r*(1.12f+.25f*sinf(t*7.2f)),r},ink,40,.213f*pinch);
    }
    splat(t-23.01f,{.068f,.352f,.064f});
   }
   if(t<7.5f){
    float u=(t-4.9f)/2.6f;
    shot({-2.37f,1.19f,.6f},{1.071f,2.58f,.33f},{-1.206f,2.276f,-1.87f},{.73f,1.93f,-1.97f},u,.914f,.44f,.14f-.22f*u);
   }else if(t<10.48f){
    float u=(t-7.5f)/2.98f;
    shot({-2.9f,1.46f,5.28f},{1.91f,1.11f,4.85f},{-.42f,1.46f,0},{.46f,1.34f,0},u,.916f,.49f);
    camera.at.x+=x*.27f;
   }else if(t<11.9f){
    shot({x-.38f,.54f,1.53f},{x+.11f,.91f,1.76f},{x,.868f,0},{x,.65f,.11f},(t-10.48f)/1.42f,.83f,.62f,.046f);
   }else if(t<16.3f){
    float u=(t-13.6f)/2.7f;
    shot({2.07f,2.71f,2.327f},{1.469f,1.76f,1.14f},{1.46f,2.17f,-.32f},{.711f,2.02f,.26f},u,.845f,.46f,.125f);
    camera.eye=camera.eye+jitter(.018f);
   }else if(t<20.56f){
    float u=(t-17.45f)/3.11f;
    shot({-.63f,1.84f,4.93f},{.47f,.93f,2.8f},{.1f,1.62f,.07f},{.078f,1.13f,.073f},u,.98f,.54f,-.17f+.21f*u);
    camera.at=camera.at+jitter(.049f*(1-u));
   }else if(t<23.01f){
    float u=(t-20.56f)/2.45f;
    float y=ny-.18f-sq(sat((t-21.14f)/1.87f))*.54f;
    shot({.62f,y-.09f,1.08f},{-.11f,y+.08f,1.17f},{.071f,y,.065f},{.071f,y,.065f},u,1.37f,.55f,-.04f);
   }else{
    float u=(t-23.01f)/2.64f;
    shot({-.32f,.578f,2.74f},{1.08f,2.27f,2.39f},{0,.69f,.062f},{.07f,.364f,.06f},u,1.01f,.51f);
   }
  }else{
   float out=ss(25.71f,29.3f,t);
   float z=1.61f+out*4.62f;
   outer(.74f+.26f*out,z,.82f*(1-out),0,1.4f-out*1.97f,.034f*(1-out));
   float wake=ss(30.16f,32.8f,t);
   float hop1=sat((t-35.28f)/.99f),hop2=sat((t-36.684f)/.74f),jump=sat((t-37.75f)/1.3f);
   float x=-.24f+.47f*hop1-.68f*hop2+.58f*jump;
   float h=.45f*bounce(hop1)+.32f*bounce(hop2)+.73f*bounce(jump);
   V pos(x,.963f+h,z-1.55f+.22f*hop1+.15f*hop2+.57f*jump);
   if(t>26.39f){
    // Outlying ink beads accelerate towards and bulk up the surviving drop.
    for(int i=0;i<18;i++){
     float a=TAU*rand1(i*32+4),k=rand1(i+1);
     float j=1-ss(28.55f+k*1.16f,30.35f+k*.86f,t);
     if(j>.02f){
      float r=.03f+.076f*k;
      V q=pos+V(cosf(a),0,sinf(a))*(j*(.58f+.94f*rand1(i+37)));
      egg(q+Y*(r*.225f),{r,r*(.42f+.66f*bounce(j)),r},ink,16);
     }
    }
    float squash=.32f+.68f*wake+.064f*sinf(8*t)*wake;
    for(float impact:{32.67f,36.27f,37.424f,39.05f}){
     float age=t-impact;
     if(age>0)squash-=.39f*cosf(age*23)*expf(-age*5);
    }
    squash+=.46f*h-.31f*gate(t,34.9f,35.42f,.18f)-.35f*gate(t,37.55f,37.92f,.12f);
    float eyes=ss(32.4f,32.726f,t)*iris(t,.56f);
    float look=-.81f+1.53f*ss(33.54f,33.71f,t)-1.51f*ss(34.314f,34.59f,t)+.95f*ss(37.72f,38.38f,t);
    hero(pos,.174f+.082f*ss(28.7f,30.9f,t),squash,.061f,eyes,look,.16f+look*.33f,-look*.16f+.28f*sinf(h*7),ss(33.02f,34.2f,t));
   }
   if(t<29.26f){
    float u=(t-25.65f)/3.61f;
    shot({1.61f,2.16f,5.9f},{-2.45f,4.51f,9.948f},{0,1.65f,1.86f},{0,1.14f,4.59f},u,1.016f,.69f,-.068f+.11f*u);
   }else if(t<32.26f){
    float u=(t-29.26f)/3;
    shot({-1.4f,4.62f,5.83f},{.34f,2.08f,6.77f},{-.17f,1.04f,4.73f},{-.21f,1.16f,4.69f},u,1.01f,.84f);
   }else if(t<35.31f){
    float u=(t-32.26f)/3.05f;
    shot({-.23f,1.4f,6.36f},{.47f,1.38f,6.21f},{-.116f,1.186f,4.68f},{-.166f,1.2f,4.72f},u,1.32f,.81f);
   }else{
    float u=ss(35.31f,39.88f,t);
    V a=pos-Y*(h*.47f);
    shot(a+V(-.64f,1.19f,3.14f),a+V(.34f,3.82f,.24f),a+Y*.24f,a+Y*.17f,u,.94f,.43f);
   }
  }
  camera.fade=ss(0,.52f,t)*ss(40,39.47f,t);
 }
 #include "village.hpp"
 void build(float time,bool end){
  t=time;ending=end;reset();camera=Camera{};camera.clock=t;camera.ending=end;
  if(ending)closing();else intro();
 }
