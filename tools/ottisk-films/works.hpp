// The mechanism in close-up. The sheet runs along +Z, traction shafts along X.
 void chassis(float spin,float jam,float travel){
  box({0,2.4f,-2.61f},{13,6,.45f},dark,.18f);
  for(int side:{-1,1}){
   box({3.57f*side,2,-.25f},{.4f,5,4.7f},mint,.14f);
   for(int j=0;j<7;j++){
    float x=side*(.56f+.43f*j);
    box({x,3.8f,-2.31f},{.28f,2.1f,.14f},black,.058f);
    disk({x,3.28f+.17f*(j%3),-2.21f},.069f,.09f,jam>.4f?EMIT|0xff531e:green,16);
   }
   for(int i=0;i<4;i++){
    arc({3.15f*side,1.3f,-2.12f+.042f*i},{(3.43f-i*.38f)*side,4.36f,-.89f},{1.25f*side,4.28f,-1.47f},.064f,i%2?red:gold,22);
   }
  }
  box({0,.13f,.61f},{7.4f,.31f,8.52f},dark,.074f);
  page(3.35f+travel,.34f);
  for(int side:{-1,1}){
   box({2.68f*side,.36f,.56f},{.41f,.14f,6.1f},iron,.047f);
   box({2.68f*side,.44f,.56f},{.118f,.04f,6.1f},brass,.012f);
  }
  // Phase each pitch circle so a tooth meets the opposite gap at the
  // line of centres. Drive the next wheel at the inverse tooth ratio.
  V hubs[]={{-2.1f,2.096f,-1.93f},{-.79f,2.436f,-1.93f},{.549f,2.036f,-1.93f},{1.91f,2.432f,-1.93f},{2.69f,1.725f,-1.93f}};
  int teeth[]={24,16,26,17,14};
  float radii[]={.85f,.58f,.9f,.61f,.493f};
  float phase=spin;
  for(int j=0;j<5;j++){
   if(j){
    V d=hubs[j]-hubs[j-1];float a=atan2f(d.y,d.x)-PI*.5f;
    phase=a+PI+(teeth[j-1]*(a-phase)-PI)/teeth[j];
   }
   tube(hubs[j]-Z*.5f,hubs[j],.129f,iron,18);
   cog(hubs[j],radii[j],teeth[j],phase,j%2?iron:brass);
  }
  for(int j=0;j<5;j++){
   V pos(-2.51f+1.236f*j,3.4f,-1.87f);
   tube(pos,pos+X*.96f,.102f,iron,18);
   for(int s=0;s<3;s++)tube(pos+X*(s*.38f),pos+X*(s*.38f+.11f),.146f,brass);
  }
  for(int j=0;j<2;j++){
   float z=-1.24f+j*.296f, y=.68f+2.304f*j;
   tube({-3.48f,y,z},{3.48f,y,z},j?.093f:.141f,iron,28);
   for(int i=-4;i<=4;i++){
    float x=.748f*i;
    if(j==0)wheel({x,y,z},spin*1.65f,.318f,.36f);
    tube({x+.18f,y,z},{x+.24f,y,z},.161f,brass,24);
   }
  }
 }
 void carriage(float x,float y,float tilt,float spin,float fault,float sprung){
  for(int j=0;j<2;j++){
   float h=2.16f+.57f*j;
   tube({-3.52f,h,-.38f},{3.52f,h,-.38f},.108f,iron,24);
   for(int s:{-1,1}){
    float minX=x+.65f*s;
    V pos(minX,h,-.38f);
    tube(pos,pos+X*(s*.19f),.185f,brass,18);
    if(!j){
     rope(198,.027f,iron,[&](float u){
      float a=TAU*14*u;
      float slip=(s==1?sprung:0);
      float bend=sinf(u*PI)*slip;
      return V(mix(minX+(.12f+slip*.46f)*s,s*3.35f,u),h+.21f*cosf(a)+.77f*bend,-.38f+.213f*sinf(a)+bend*.63f);
     },7);
    }
   }
  }
  for(int i=0;i<4;i++){
   V a(x-.34f+i*.21f,y+1.39f,0),b(-1.5f+i*.26f,5.63f+.24f*sinf(t*3+i),.55f),c(2.94f,3.91f,-1.79f);
   arc(a,b,c,.078f,i==0?red:i==1?gold:i==2?mint:black,43);
  }
  Pose save=m;m=m.moved({x,y,0}).rz(tilt);
  box({0,.865f,-.087f},{1.42f,1.21f,.891f},black,.115f);
  box({0,.985f,.25f},{1.48f,1.02f,.386f},body,.087f);
  box({0,1.22f,.451f},{1.13f,.31f,.067f},dark,.045f);
  for(int j=0;j<7;j++)box({-.43f+.144f*j,1.22f,.492f},{.061f,.147f,.036f},fault>.5f?(j%2?red:EMIT|0xff3814):j<3+sinf(7*t)*3?green:mint,.009f);
  for(int s:{-1,1}){
   bolt({.572f*s,.618f,.45f},.081f,spin+.821f*s);
   bolt({.641f*s,1.366f,.451f},.038f,.143f);
   box({s*.64f,.35f,.04f},{.162f,.58f,.67f},iron,.055f);
  }
  cog({0,.776f,.478f},.234f,12,spin*2,brass);
  for(int s:{-1,1}){
   box({s*.443f,.831f,.445f},{.312f,.206f,.019f},dark,.009f);
   for(int i=0;i<5;i++){
    box({s*.443f,.751f+i*.039f,.458f},{.26f,.018f,.013f},black,.005f);
    box({s*.443f,.762f+i*.039f,.461f},{.26f,.006f,.009f},mint);
   }
   for(int i=0;i<3;i++)box({s*(.337f+.047f*i),.625f,.447f},{.027f,.051f,.012f},brass);
   box({.645f*s,.345f,.373f},{.111f,.32f,.039f},dark,.014f);
   bolt({.645f*s,.347f,.395f},.038f,.22f);
  }
  for(int i=0;i<13;i++)box({-.43f+i*.072f,1.101f,.489f},{.007f,i%2?.014f:.029f,.007f},iron);
  box({0,.215f,.02f},{1.08f,.48f,.78f},0x243e46,.078f);
  for(int j=0;j<18;j++)box({-.424f+.05f*j,.23f,.421f},{.028f,.24f,.033f},brass,.006f);
  box({0,-.045f,.03f},{1.16f,.127f,.822f},brass,.031f);
  box({0,-.02f,.443f},{1.08f,.012f,.004f},0x804d21);
  for(int i:{-1,1})bolt({.498f*i,-.056f,.444f},.024f,.78f);
  for(int j=0;j<4;j++){
   V p(-.375f+.25f*j,-.107f,.06f);
   tube(p,p-Y*.11f,.115f,iron,18,.086f);
   tube(p-Y*.11f,p-Y*.222f,.08f,brass,16,.059f);
   tube(p-Y*.119f,p-Y*.135f,.083f,black,20);
   tube(p-Y*.201f,p-Y*.215f,.065f,iron,20);
   tube(p-Y*.221f,p-Y*.226f,.034f,black,16);
   ring(p+V(0,-.085f,.097f),.048f,.006f,iron,24);
   disk(p+V(0,-.085f,.096f),.046f,.011f,j==3?red:j==2?black:j==0?mint:gold,12);
  }
  m=save;
 }
 void particles(V p,float start,float count,C color,float force){
  for(int i=0;i<int(count);i++){
   int j=i*11+23;
   float t0=t-start-rand1(i+1)*.43f;
   if(t0<0||t0>1.91f)continue;
   float a=rand1(j)*TAU,k=force*(.31f+rand1(j+1)*.69f);
   V vel(cosf(a)*k,k*(.4f+rand1(j+2)*.75f),sinf(a)*k*.6f);
   float fall=12.f,u=t0;
   float r=.017f+rand1(j+3)*.068f;
   float hit=(vel.y+sqrtf(sq(vel.y)+4*fall*(p.y-.34f)))/(2*fall);
   if(u>=hit){
    if(color!=ink)continue;
    V q=p+vel*hit;
    if(fabsf(q.x)<2.33f&&q.z<3.25f)egg({q.x,.344f,q.z},{r*1.68f,r*.34f,r*1.31f},ink,12);
   }else{
    V q=p+vel*u-Y*(fall*u*u);
    if(color==ink)egg(q,{r,r*1.32f,r},ink,12);
    else tube(q,q+(vel-Y*(2*fall*u))*.057f,r*.18f,i%3?color:light,6);
   }
  }
 }
 void splat(float age,V base){
  // The drop spreads into a lamella. Its rim forks into jets, then collapses.
  float a=sat(age/.76f),splash=sinf(PI*a);
  float R=.115f+.412f*ss(.0f,.44f,age)-.22f*ss(.54f,1.42f,age);
  if(age<0)return;
  egg(base+Y*.018f,{R,.042f+.116f*(1-a),R},ink,48);
  if(age<.76f){
   grid(96,10,ink,[&](float i,float j){
    float ang=i*TAU,prong=.42f+.18f*sinf(9*ang+.34f)+.05f*cosf(5*ang);
    float r=R*(.38f+.63f*j*j)+.04f*cosf(9*ang)*j;
    V dir(cosf(ang),0,sinf(ang));
    V p=base+dir*r+Y*(.026f+prong*j*splash);
    add(p,(dir*(-prong*splash)+Y*(j*1.26f*R)).unit());
   });
  }
  for(int j=0;j<27;j++){
   float ang=TAU*j/27,k=rand1(j+39);
   float u=sat((age-j%3*.02f)/(.65f+.41f*k));
   float r=(.029f+.042f*k)*ss(1.6f,1.32f,age);
   if(r<.002f)continue;
   float reach=(.75f+.65f*rand1(j+34))*u;
   V dir(cosf(ang),0,sinf(ang));
   V q=base+dir*reach+Y*(r*.37f+4*u*(1-u)*(.26f+.51f*k));
   egg(q,{r,r*(u<1?1.52f:.4f),r},ink,12);
  }
 }
