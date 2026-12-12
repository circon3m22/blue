// The last illustration unfolds into a miniature book built from creased panels.
 void pine(V foot,float height,float a){
  if(height<.04f)return;
  tube(foot,foot+Y*(height*.64f),.039f,0x84412e,7,.028f);
  for(int j=0;j<3;j++){
   V p=foot+Y*(height*(.209f+.207f*j));
   float r=height*(.255f-.043f*j);
   for(int i=0;i<8;i++){
    V d=V(cosf(a+i*PI*.25f),0,sinf(a+i*PI*.25f))*r;
    V u=V(cosf(a+(i+1)*PI*.25f),0,sinf(a+(i+1)*PI*.25f))*r;
    V top=p+Y*(height*.39f);
    face(p+d,p+u,top,top,i%2?0x318673:0x5bad8e);
   }
  }
 }
 void lantern(V origin,float w,float h,bool on){
  auto pane=on?EMIT|0xffbf55:0x22585c;
  box(origin,{w+.058f,h+.065f,.058f},dark,.011f);
  box(origin+Z*.036f,{w,h,.019f},pane,.009f);
  for(int i=-1;i<=1;i++){
   box(origin+V(w*.5f*i,0,.053f),{.024f,h+.05f,.034f},lid,.004f);
   box(origin+V(0,h*.5f*i,.053f),{w+.05f,.023f,.034f},lid,.005f);
  }
  box(origin+V(0,-h*.5f-.031f,.062f),{w+.11f,.039f,.106f},mint,.008f);
 }
 void house(V p){
  float k=ss(21.86f,23.24f,t);
  float q=ss(22.7f,24.3f,t);
  Pose old=m;
  // Pencil outline tracks the feet of the folded scenery.
  V marks[]={{-1.11f,0,-.17f},{0,0,-1.05f},{1.11f,0,-.17f},{.88f,0,-.17f},{.88f,0,.961f},{-.88f,0,.961f},{-.88f,0,-.17f},{-1.11f,0,-.17f}};
  float drawn=sat((t-17.35f)/4.59f)*7;
  V tip=p+marks[0];
  for(int j=0;j<7;j++){
   if(drawn<=j)continue;
   V end=p+mix(marks[j],marks[j+1],sat(drawn-j));
   tube(p+marks[j]+Y*.002f,end+Y*.002f,.011f,0x314953,6);
   tip=end;
  }
  if(t>16.08f&&t<22.79f){
    float above=1.94f*(1-ss(16.08f,17.35f,t)+ss(21.95f,22.79f,t));
    V lift(above*.74f,above,-above*.21f);
    pencil(tip+lift,tip+lift+V(2.38f+.25f*cosf(4*t),3.63f,-1.41f+.43f*sinf(t*3)),gold);
  }
  if(k<=0)return;
  m=m.moved(p);
  const Pose stage=m;
  float wall=1.14f*k+.046f*sinf(15*t)*gate(t,22.61f,23.82f,.29f);
  float hip=wall+.714f*q;
  float front=.382f;
  // Two hinged side leaves, a book board, and a gabled facade.
  box({0,.028f,0},{2.11f,.059f,1.21f},0xc67c43,.023f);
  box({0,wall*.5f,0},{1.87f,wall,.76f},0xf3b568,.012f);
  for(float side:{-1.f,1.f}){
   box({.897f*side,wall*.5f,front},{.081f,wall,.068f},cream,.012f);
   if(k>.2f){
    face({0,wall,front},{.929f*side,wall,front},{0,hip,front},{0,hip,front},lid);
    face({0,wall,-front},{.929f*side,wall,-front},{0,hip,-front},{0,hip,-front},lid);
   }
   m=stage.moved({0,hip,0}).rz(-side*atanf((hip-wall)/.925f));
   float len=1.11f*sqrtf(1+sq((hip-wall)/.925f));
   box({side*len*.5f,.046f,0},{len,.085f,1.094f},0xa43d2d,.014f);
   for(int i=0;i<6;i++)box({side*(i+.54f)*len/6,.093f,0},{len/6+.003f,.023f,1.061f},i%2?0xf26437:0xdf4b28,.009f);
   box({side*len*.5f,.033f,.557f},{len+.034f,.121f,.044f},0xe44723,.012f);
   m=stage;
  }
  if(k>.65f){
   bool on=t>24.97f;
   for(int i:{-1,1})lantern({.59f*i,wall*.55f,front+.027f},.365f,k*.394f,on&&(i<0||t>25.52f));
   box({0,wall*.406f,front+.023f},{.516f,.84f*k,.043f},0x561f20,.021f);
   box({0,wall*.406f,front+.049f},{.457f,.814f*k,.018f},t>26.2f?EMIT|0xffb94a:black,.012f);
   m=stage.moved({-.221f,.056f,front+.077f}).ry(-1.85f*ss(26.19f,26.86f,t)+1.85f*ss(34.15f,34.79f,t));
   box({.219f,.395f*k,0},{.441f,.799f*k,.041f},0x176464,.016f);
   for(int i=0;i<3;i++)box({.078f+.144f*i,.395f*k,.028f},{.126f,.741f*k,.027f},mint,.013f);
   disk({.354f,.36f*k,.067f},.048f,.061f,brass);
   m=stage;
   if(q>.45f){
    disk({0,wall+.172f,front+.017f},.199f*q,.055f,dark);
    disk({0,wall+.172f,front+.057f},.155f*q,.021f,on?light:mint);
    ring({0,wall+.172f,front+.071f},.167f*q,.026f,brass);
    box({.68f,hip-.073f,-.161f},{.24f,.83f*q,.244f},0x883b30,.009f);
    box({.68f,hip-.073f+.412f*q,-.161f},{.296f,.093f,.293f},red,.014f);
   }
  }
  m=old;
  for(int j=0;j<12;j++){
   float delay=23.23f+.16f*j;
   float r=ss(delay,delay+.61f,t);
   float x=(1.34f+rand1(j+1)*.719f)*(j%2?1.f:-1.f);
   float z=rand1(58+j)*2.34f-1.3f;
   pine(p+V(x,0,z),r*(.55f+rand1(j+63)*1.018f),t*.08f+j);
  }
  for(int side:{-1,1}){
   float fence=ss(25.47f,26.19f,t);
   if(fence>.01f){
    box(p+V(1.03f*side,.12f*fence,1.004f),{.98f,.078f,.044f},0xfad184);
    for(int j=0;j<7;j++){
     float h=(.332f+.174f*bounce(sat((t-25.49f-.069f*j)/.4f)))*fence;
     box(p+V((.542f+j*.16f)*side,h*.5f,1.04f),{.112f,h,.054f},cream,.014f);
    }
   }
  }
  for(int i=0;i<36;i++){
   float s=ss(23+i*.124f,23.5f+i*.124f,t);
   if(s==0)continue;
   V a=p+V((1.37f+.69f*rand1(i+1))*(i%2?-1:1),.012f,.51f+1.3f*rand1(i*5));
   V tip=a+V(.041f*sinf(t*3+i),.119f*s+.093f*s*rand1(i+11),0);
   tube(a,tip,.01f,body,6);
   for(int j=0;j<5;j++)egg(tip+polar(j*TAU/5.f,.047f*s),ball(.033f*s),i%3==0?red:i%2?gold:cream,8);
   egg(tip+Z*.031f,ball(.03f),light,8);
  }
  if(t>24.78f)for(int j=0;j<63;j++){
   float q=fract(t*.26f+rand1(j));
   V point=p+V((rand1(j*5)-.5f)*4.84f+.17f*cosf(2*t+j),q*2.59f,(rand1(j*3)-.32f)*3.27f+.15f*sinf(t+j));
   float r=.023f*sinf(q*PI)*(.6f+.35f*sinf(5*t+j));
   egg(point,ball(r),j%3?EMIT|0xffbf43:light,8);
  }
 }
 void closing(){
  camera.night=.24f+.67f*ss(13,27,t);
  float push=ss(4.51f,4.76f,t);
  float spin=-max(0.f,t-5.22f)*2.5f;
  if(t<11.75f){
   float advance=ss(8,12.41f,t);
   chassis(spin,1-push,advance*1.04f);
   if(t<6.11f||t>8.26f)carriage(-1.03f+ss(8.31f,9.91f,t)*2.53f,1.42f+.28f*sinf(5*t),.21f*(1-push),spin,1-push,1-push);
   V key(.87f,.346f,.87f);
   tube(key,key+Y*.106f,.446f,dark,48);
   tube(key+Y*.081f,key+Y*.135f,.39f,brass,48);
   tube(key+Y*.126f,key+Y*(.275f-.129f*push),.338f,push>.6f?green:red,48);
   float a=ss(.53f,2.77f,t),hop=sat((t-3.71f)/.94f),depart=ss(8.3f,9.78f,t);
   V start(-1.47f,.352f,.47f),mid(-.13f,.352f,.81f);
   V pos=mix(mix(start,mid,a),key+Y*(.267f-.125f*push),hop);
   pos=pos+Y*(.126f*fabsf(sinf(PI*a*3))+.74f*bounce(hop));
   pos=mix(pos,V(.51f,.352f,1.51f),depart)+Y*(.31f*bounce(depart))+Z*(advance*2.26f);
   hero(pos,.258f,1+.046f*sinf(9*t)-.41f*gate(t,3.39f,3.88f,.18f)-.36f*gate(t,4.54f,4.95f,.119f)+.36f*bounce(hop),.047f,iris(t),.67f-depart,.65f-.74f*push,-.18f+.3f*push,1);
   for(int i=0;i<4;i++){
    float u=ss(.81f+.25f*i,3.14f+.19f*i,t);
    V p=mix(start-X*(.24f+i*.21f),V(-1.51f+.413f*i,.349f,1.185f+.15f*(i%2)),u);
    p.y+=.21f*fabsf(sinf(PI*3*u))+.395f*bounce((t-4.81f-i*.082f)/.64f);
    p=p+Z*(2.08f*advance)+X*(advance*.314f);
    hero(p,.122f+i*.017f,1+.09f*sinf(t*6+i),0,iris(t,.25f*i),.6f,.63f-.77f*depart,.13f*cosf(t*5+i),0,1);
   }
   if(t<3.19f){
    shot({-1.39f,.79f,2.22f},{.62f,2.01f,4.08f},{-1.46f,.58f,.52f},{-.48f,.64f,.942f},t/3.19f,.93f,.52f);
   }else if(t<6.11f){
    float a=(t-3.19f)/2.92f;
    shot({1.8f,1.18f,3.42f},{.02f,.8f,3.12f},{.31f,.676f,.844f},{.832f,.81f,.81f},a,1.03f,.59f,.071f-.11f*a);
    camera.at.y+=.46f*bounce(hop);
   }else if(t<8.26f){
    float a=(t-6.11f)/2.15f;
    shot({1.98f,1.52f,.18f},{-1.93f,2.4f,1.22f},{.79f,2.21f,-1.98f},{-.64f,1.78f,-1.927f},a,1.05f,.82f,.151f*(1-a));
   }else{
    float a=(t-8.26f)/3.49f;
    shot({-.64f,3.27f,4.21f},{1.09f,1.37f,5.78f},{-.36f,.61f,1.24f},{-.35f,.48f,3.441f},a,.79f,.59f);
   }
  }else{
   float out=ss(11.45f,15.92f,t);
   float tray=2.17f+4.23f*out;
   float lamp=ss(34.62f,37.53f,t);
   outer(.65f+.35f*out,tray,.75f*(1-out)+.26f*(1-lamp),0,1.53f-out*2,0);
   V home(0,.965f,tray-2.37f);
   house(home);
   float gather=ss(15.68f,17.42f,t);
   for(int j=0;j<5;j++){
    float r=j?.098f+j*.013f:.213f;
    float x=j?(-1.26f+.514f*(j-1)):.99f;
    float drift=(j?(-1.94f+j*.74f):1.24f);
    V p=mix(V(x,0,1.47f-.13f*(j%2)),V(drift,0,1.59f+.24f*cosf(4*j)),gather);
    p.y=.19f*fabsf(sinf(gather*TAU))+.191f*bounce((t-22.1f-j*.051f)/.65f);
    float start=j?26.74f+(j-1)*.856f:31.08f;
    float f=ss(start,start+(j?1.13f:2.73f),t);
    float stop=j?0:ss(31.1f,31.99f,t)*ss(33.05f,32.59f,t);
    p.x=mix(p.x,.048f,ss(0,.58f,f));
    p.z=mix(p.z,.472f,ss(.25f,1,f));
    p.y=.068f*f+(j?.215f:.32f)*fabsf(sinf(f*PI*2));
    p.x+=.12f*stop;
    p.z+=stop*.09f;
    float vanish=1-ss(.834f,1,f);
    if(vanish>.03f&&tray+p.z-2.37f>1.82f){
     float turn=ss(16.12f,17.33f,t)*2.76f-ss(25.26f,26.35f,t)*2.73f+ss(start,start+.49f,t)*2.98f-stop*2.92f;
     hero(home+p,r*vanish,1+.055f*sinf(8*t+j),.06f,iris(t,j*.17f),sinf(t*3+j),turn,.13f*sinf(t*5+j),j?0:1,j);
    }
   }
   if(t>34.88f){
    // A wink through the attic window, and the same four dots downstairs.
    float s=ss(34.88f,35.28f,t);
    V pane=home+V(0,1.312f,.46f);
    egg(pane,{.141f*s,.149f*s,.03f*s},ink);
    for(int i:{-1,1})egg(pane+V(.051f*i,.015f,.033f),{.019f,.032f*max(.075f,iris(t,.39f)),.011f},light,18);
    for(int i:{-1,1})for(int j:{-1,1}){
     float f=ss(35.24f+.31f*i+.13f*j,35.85f+.31f*i+.13f*j,t);
     if(f>.04f){
      V spot=home+V(.59f*i+.078f*j,.523f,.475f);
      egg(spot,{.063f,.079f*f,.024f},ink);
      egg(spot+Z*.023f,{.012f,.021f*f,.009f},light);
     }
    }
   }
   if(t<15.98f){
    float u=(t-11.75f)/4.23f;
    shot({-3.17f,2.47f,7.81f},{1.38f,2.12f,8.52f},{0,1.53f,2.06f},{.05f,1.143f,5.51f},u,.881f,.47f);
   }else if(t<18.02f){
    float u=(t-15.98f)/2.04f;
    shot({.561f,1.44f,7.51f},{-.52f,2.03f,7.99f},{.421f,1.16f,5.61f},{0,1.14f,5.27f},u,.716f,.81f);
   }else if(t<22.37f){
    float u=(t-18.02f)/4.35f;
    shot({1.67f,5.81f,4.49f},{-.99f,5.59f,5.28f},{.225f,.974f,4.27f},{0,1,4.38f},u,1.04f,.46f,-.16f+.28f*u);
   }else if(t<26.92f){
    float u=(t-22.37f)/4.55f;
    shot({-2.56f,2.398f,7.49f},{1.085f,3.11f,8.72f},{0,1.27f,4.433f},{0,1.936f,4.18f},u,.899f,.57f);
   }else if(t<31.32f){
    float u=(t-26.92f)/4.4f;
    shot({-1.64f,1.54f,7.69f},{1.23f,1.91f,7.97f},{-.12f,1.314f,5},{.56f,1.352f,5.08f},u,.907f,.46f);
   }else if(t<34.83f){
    float u=(t-31.32f)/3.51f;
    shot({.55f,1.59f,7.47f},{-.14f,1.34f,6.26f},{.777f,1.29f,5.34f},{0,1.364f,4.57f},u,1.04f,.56f);
   }else if(t<37.46f){
    float u=(t-34.83f)/2.63f;
    shot({-.29f,2.19f,5.74f},{.46f,2.37f,6.33f},{0,2.24f,4.42f},{0,1.883f,4.42f},u,.79f,.482f);
   }else{
    float u=(t-37.46f)/2.54f;
    shot({2.22f,2.98f,9.42f},{4.05f,4.41f,12.7f},{0,1.87f,4.283f},{0,1.762f,3.327f},u,.99f,.64f);
   }
  }
  camera.fade=ss(0,.38f,t)*ss(40,38.82f,t);
 }
