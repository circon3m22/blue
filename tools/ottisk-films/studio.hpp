// Studio coordinates in decimetres. The output deck is at y=.91.
 void leaf(V root,V tip,float size,C color){
  V d=(tip-root).unit(),side=cross(d,Z).unit()*size;
  grid(10,4,color,[&](float u,float v){
   float b=2*v-1,along=sinf(PI*u);
   V mid=mix(root,tip,u)+Y*(along*.22f);
   add(mid+side*(b*along)+Z*(along*(1-b*b)*.1f), (Z+side*(3*b)+d*(u-.5f)).unit());
  });
  arc(root,(root+tip)*.5f+V(0,.4f,.16f),tip,.012f,0x93bd65);
 }
 void plant(V p,float s){
  tube(p,p+Y*s,.54f*s,0xab4430,32,.73f*s);
  tube(p+Y*(.83f*s),p+Y*s,.77f*s,0xf39056,32);
  tube(p+Y*s,p+Y*(1.015f*s),.64f*s,0x563832,28);
  for(int i=1;i<17;i++){
   V a=p+Y*s,b=a+V((rand1(i)-.49f)*3.25f,rand1(i+1)*1.75f+.47f,(rand1(i+4)-.5f)*1.4f)*s;
   leaf(a,b,s*(.13f+rand1(126+i)*.15f),i%3==0?0x89b657:i%2?0x33765c:0x5da977);
  }
 }
 void book(V center,V dims,C color,float a){
  Pose save=m;m=m.moved(center).ry(a);
  box({},dims,cream,.055f);
  for(int i:{-1,1})box({0,dims.y*.5f*i,0},{dims.x+.09f,.055f,dims.z+.1f},color,.023f);
  box({0,0,dims.z*.5f},{dims.x+.077f,dims.y+.047f,.14f},color,.06f);
  for(int i:{-1,1})for(int j=0;j<2;j++)box({(dims.x*.43f-j*.09f)*i,0,dims.z*.5f+.074f},{.034f,dims.y,.016f},brass);
  m=save;
 }
 void studio(){
  C tealWall=0x5d9392;
  box({0,-.34f,1},{25,.7f,17},WOOD|0xb5774a,.19f);
  for(int j=0;j<7;j++)box({0,.012f,-6.f+j*2.35f},{25,.006f,.012f},0x513627);
  box({-11.81f,4,0},{.4f,26,27},tealWall);
  box({0,4,-6.5f},{40,26,.4f},tealWall);
  box({-3.9f,5.7f,-6.12f},{8.9f,9,.24f},0xf0cd91,.13f);
  box({-3.9f,5.7f,-5.95f},{8.35f,8.48f,.1f},EMIT|(camera.night>.7f?0x283a69:0xfff6df));
  if(camera.night>.7f){
   disk({-5.8f,5.9f,-5.85f},.7f,.08f,light,52);
   for(int i=0;i<38;i++)egg({rand1(i)*7-7.6f,rand1(i+12)*6+2,-5.85f},ball(.025f),light,6);
  }
  for(int i=0;i<3;i++)box({-6.1f+i*2.2f,5.6f,-5.78f},{.12f,8.34f,.23f},lid,.023f);
  for(int i=0;i<2;i++)box({-3.9f,3.8f+i*3.1f,-5.78f},{8.5f,.14f,.22f},lid,.045f);
  box({-3.85f,1.34f,-5.6f},{9.2f,.21f,1.25f},lid,.055f);
  plant({-6.95f,1.45f,-5.3f},1.09f);
  box({5.2f,3.1f,-5.65f},{7.4f,.18f,1.3f},WOOD|0xcd8b59,.05f);
  for(int i=0;i<13;i++){
   float h=1.22f+rand1(i)*1.3f;
   V a(2+i*.34f,3.19f+h/2,-5.69f);
   box(a,{.32f,h,1.12f},i%3==0?0xc56642:i%2?0x2d545b:0xecbd80,.06f);
   box(a+V(0,-h/4,.56f),{.27f,.04f,.01f},brass);
   box(a+V(0,h/5,.56f),{.2f,.41f,.01f},cream);
  }
  plant({7.31f,3.19f,-5.75f},.8f);
  // Cable drops behind the chassis, and a brushed brass task lamp.
  arc({3.21f,.31f,-1.7f},{4.35f,-.2f,-1.83f},{5.97f,.15f,-3.9f},.065f,black);
  arc({5.97f,.15f,-3.9f},{7.41f,.19f,-3.8f},{12,.12f,-2.8f},.065f,black);
  V a(-5.95f,.16f,-.6f),b=a+V(-.68f,3.55f,-.3f),d=b+V(2.15f,1.75f,0);
  tube(a-Y*.1f,a+Y*.1f,1.18f,dark,48);tube(a,a+Y*.14f,1.055f,mint,48,.84f);
  for(int i:{-1,1}){
   tube(a+X*(.12f*i),b+X*(.12f*i),.054f,brass);
   tube(b+Y*(.12f*i),d+Y*(.12f*i),.065f,dark);
  }
  for(V pt:{a,b,d}){disk(pt,.2f,.33f,brass);bolt(pt+Z*.18f,.095f,.3f);}
  V axis=V(.51f,-1,.3f).unit();
  tube(d+axis*.14f,d+axis*.49f,.31f,dark,32);
  tube(d+axis*.46f,d+axis*1.17f,.3f,mint,42,1.09f);
  tube(d+axis*1.167f,d+axis*1.22f,1.095f,brass,42);
  tube(d+axis*1.22f,d+axis*1.225f,.996f,light,42);
  egg(d+axis*1.18f,ball(.29f),light);
  plant({5.5f,.03f,-.38f},1.44f);
  book({5.64f,.282f,2.4f},{3.29f,.42f,2.2f},dark,-.09f);
  book({5.53f,.72f,2.49f},{2.91f,.35f,2.05f},red,.13f);
  book({5.49f,1.11f,2.58f},{2.9f,.32f,2.04f},lid,-.18f);
  pencil({4.16f,1.417f,2.85f},{6.55f,1.42f,2.46f},mint);
  // Ceramic mug, crema, sketchbook, and two pencils.
  a={-5.12f,.06f,2.79f};
  tube(a,a+Y*1.55f,.674f,0xd95634,56,.78f);
  tube(a+Y*1.4f,a+Y*1.56f,.793f,lid,56);
  tube(a+Y*1.55f,a+Y*1.566f,.706f,0x4a251f,56);
  rope(30,.128f,red,[&](float u){return a+V(-.54f-.64f*sinf(u*PI),.85f+.49f*cosf(u*PI),0);});
  book({-5.21f,.177f,5.32f},{3.5f,.214f,2.58f},mint,-.29f);
  pencil({-6.36f,.42f,5.7f},{-3.78f,.42f,5.12f},gold);
  pencil({3.44f,.13f,5.96f},{6.46f,.13f,4.35f},red);
  pencil({4.2f,.13f,6.53f},{6.89f,.13f,4.57f},gold);
 }
 void wheel(V pos,float angle,float radius,float len){
  Pose save=m;m=m.moved(pos).rx(angle);
  tube(-X*len*.5f,X*len*.5f,radius,black,32);
  for(int j=0;j<18;j++){
   box(Y*radius,{len-.014f,radius*.14f,radius*.155f},0x28404b,.009f);
   m=m.rx(TAU/18);
  }
  m=save;
 }
 void meter(V pos,float radius,float angle){
  Pose save=m;m=m.moved(pos);
  disk({},radius,.088f,dark,52);
  disk(Z*.055f,radius*.882f,.035f,lid,52);
  ring(Z*.075f,radius*.91f,.044f,brass);
  for(int j=0;j<=30;j++){
   Pose base=m;m=m.rz(2.16f-j*.144f);
   box({0,radius*.734f,.083f},{radius*.039f,radius*(j%3?.083f:.19f),.016f},j>23?red:black);
   m=base;
  }
  // Recessed counter, fine calibration scale, red limit arc.
  box({0,-radius*.55f,.08f},{.213f,.078f,.014f},black,.006f);
  for(int j=0;j<4;j++){
   float x=(j-1.5f)*.048f;
   box({x,-radius*.55f,.089f},{.041f,.062f,.006f},0x324855);
   int digits[]={63,63,109,91}; // 0 0 5 2
   for(int i=0;i<7;i++)if(digits[j]&(1<<i)){
    int sx[]={0,1,1,0,-1,-1,0},sy[]={2,1,-1,-2,-1,1,0};
    box({x+.01f*sx[i],-radius*.55f+.011f*sy[i],.093f},sx[i]?V(.005f,.022f,.003f):V(.021f,.005f,.003f),cream);
   }
  }
  for(int j=0;j<=60;j++){
   float a=PI*.5f+2.16f-j*.072f;
   if(j%2)disk(polar(a,radius*.795f)+Z*.078f,.004f,.01f,j>46?red:dark,7);
   if(j%6==0)disk(polar(a,radius*.607f)+Z*.078f,.009f,.01f,j>46?red:dark,9);
  }
  rope(19,.007f,red,[&](float u){return polar(.45f-u*1.06f,radius*.836f)+Z*.079f;});
  ring(Z*.075f,radius*.525f,.004f,brass);
  disk(Z*.139f,radius*.139f,.08f,dark,24);disk(Z*.188f,radius*.076f,.035f,brass,24);
  m=m.rz(-angle);box({0,radius*.27f,.113f},{radius*.057f,radius*.88f,.026f},red,.012f);
  m=save;
 }
 void brand(V p){
  // Raised enamel lettering, plotted with the same brass extrusion as the keys.
  Pose old=m;m=m.moved(p);
  auto bar=[&](float x,float y,float a,float b){box({x,y,0},{a,b,.037f},lid,.009f);};
  bar(-.48f,0,.045f,.28f);
  for(float y:{.064f,-.064f}){
   bar(-.43f,y+.064f,.108f,.041f);bar(-.43f,y-.064f,.108f,.041f);
   rope(13,.021f,lid,[&](float u){return V(-.38f,y)+polar((u-.5f)*PI,.065f);});
  }
  bar(-.21f,0,.044f,.28f);bar(-.14f,-.12f,.15f,.044f);
  for(float x:{.045f,.205f})bar(x,.04f,.045f,.205f);
  rope(14,.022f,lid,[](float u){return V(.125f,-.06f)+polar(PI+PI*u,.08f);});
  bar(.32f,0,.044f,.28f);for(int i=-1;i<=1;i++)bar(.392f,.12f*i,.158f,.044f);
  m=old;
 }
 void outer(float feed,float tray,float running,float fault,float needle,float shake){
  studio();
  for(int j=1;j<108;j++){
   V q((rand1(j*6)-.54f)*15,rand1(j*7)*6+.17f,rand1(j*8)*10-4);
   q=q+V(sinf(t*.74f+j)*.22f,cosf(t*.45f+j*3)*.51f,.12f*cosf(.8f*t+j));
   egg(q,ball(.003f+.009f*rand1(j*9)),EMIT|0xf4cf87,6);
  }
  Pose save=m;
  m=m.moved(V(shake*sinf(t*73),shake*.6f*fabsf(cosf(t*58)),0)).rz(shake*.14f*sinf(t*41));
  for(int i:{-1,1})for(int j:{-1,1})box({3.05f*i,.16f,1.58f*j},{1,.28f,.61f},black,.09f);
  box({0,.45f,0},{7.46f,.52f,4.45f},dark,.195f);
  box({0,.67f,0},{7.67f,.33f,4.62f},body,.13f);
  box({0,1.8f,-.5f},{7.68f,2.28f,3.42f},body,.24f);
  box({0,1.41f,1.33f},{6.21f,1.22f,.33f},black,.08f);
  // Platen, traction tyres, paper guides and retractable tray.
  tube({-3.15f,1.41f,1.77f},{3.15f,1.41f,1.77f},.116f,iron,32);
  for(int i=-3;i<=3;i++)wheel({.82f*i,1.34f,1.77f},-feed*4,.288f,.31f);
  box({0,.773f,3.79f},{5.66f,.226f,5.21f},dark,.095f);
  box({0,.82f,5.1f},{5.39f,.154f,3.38f},0x3f6260,.065f);
  for(int i=-4;i<=4;i++)box({.59f*i,.905f,4.29f},{.064f,.045f,4.57f},0x77938a,.015f);
  if(tray>1.46f)page(tray,.958f);
  for(int side:{-1,1}){
   float x=side*3.43f;
   box({x,1.33f,1.65f},{.90f,1.12f,1.336f},body,.164f);
   box({x,1.42f,2.32f},{.55f,.74f,.042f},dark,.022f);
   for(int j=0;j<7;j++)box({x,1.114f+.096f*j,2.35f},{.49f,.044f,.068f},mint,.02f);
   box({2.78f*side,.965f,3.89f},{.15f,.2f,4.98f},body,.069f);
   bolt({x,.931f,2.326f},.065f,.93f);
   for(int j=0;j<15;j++){
    box({side*3.83f,1.68f,-1.84f+.17f*j},{.043f,.84f,.07f},dark,.019f);
   }
  }
  box({0,1.822f,1.8f},{7.65f,.125f,.91f},black,.046f);
  box({0,2.31f,1.42f},{7.802f,1.14f,1.9f},mint,.212f);
  box({0,1.84f,2.295f},{6.13f,.106f,.18f},brass,.05f);
  box({0,2.979f,0},{7.83f,.196f,4.66f},black,.089f);
  box({0,3.188f,0},{7.88f,.421f,4.7f},lid,.19f);
  box({0,3.396f,.46f},{7.234f,.114f,2.78f},0xf0d6a5,.05f);
  box({0,3.46f,1.6f},{2.07f,.053f,.096f},brass,.021f);
  // Recessed lid seam, embossed ribs, hinge caps and rear fasteners.
  for(int j=0;j<9;j++)box({-2.85f+.104f*j,3.456f,.78f},{.043f,.009f,1.23f},dark,.004f);
  for(int i:{-1,1}){
    float x=i*2.824f;
    tube({x-.36f,3.448f,-.9f},{x+.36f,3.448f,-.9f},.074f,brass,24);
    for(int u:{-1,1})box({x+.204f*u,3.44f,-.9f},{.166f,.19f,.29f},dark,.053f);
    box({3.89f*i,2.453f,1.28f},{.046f,.53f,1.27f},dark,.014f);
    for(int j=0;j<10;j++)box({3.922f*i,2.45f,.754f+j*.117f},{.041f,.48f,.041f},mint,.02f);
  }
  for(int j=0;j<31;j++){
   box({-.97f+j*.064f,3.453f,1.38f},{.01f,.009f,j%5?.048f:.091f},body);
  }
  // Rear sheet feeder.
  box({0,3.41f,-1.432f},{5.76f,.093f,.615f},black,.043f);
  Pose p=m;m=p.moved({0,3.39f,-1.51f}).rx(-.19f);
  box({0,1.16f,-.17f},{5.356f,2.4f,.23f},dark,.089f);
  for(int side:{-1,1})box({2.456f*side,.545f,0},{.205f,1.16f,.48f},body,.045f);
  float exposed=3.48f-3.65f*feed;
  if(exposed>0)box({0,exposed*.5f,.053f},{4.71f,exposed,.023f},cream);
  m=p;
  box({0,2.344f,2.378f},{5.86f,.741f,.094f},dark,.047f);
  brand({-2.12f,2.334f,2.442f});
  for(float y:{2.008f,2.675f})box({0,y,2.424f},{5.62f,.009f,.005f},iron);
  for(int j=0;j<=22;j++)box({-.95f+j*.096f,2.123f,2.427f},{.01f,j%2?.022f:.053f,.007f},iron);
  for(int j=0;j<3;j++)box({-2.51f+j*.133f,2.118f,2.43f},{.112f,.021f,.006f},j==0?mint:j==1?gold:red);
  for(int j=0;j<11;j++)box({-.95f+.192f*j,2.35f,2.443f},{.072f,.32f,.048f},j<running*11?(fault>.5f?EMIT|0xff4021:green):0x416462,.02f);
  for(int i=0;i<5;i++){
   float pos=-.929f+i*.481f;
   box({pos,2.564f,2.433f},{.127f,.018f,.012f},iron);
  }
  for(int j=0;j<3;j++){
   V x(1.63f+j*.43f,2.34f,2.46f);
   disk(x,.18f,.11f,black);disk(x+Z*.068f,.135f,.14f,j==2?red:lid);
   if(j==2)ring(x+Z*.141f,.077f,.013f,fault>.3f?light:brass);
   else {
    box(x+Z*.141f,{.127f,.021f,.005f},dark);
    if(j==1)box(x+Z*.141f,{.021f,.127f,.005f},dark);
   }
  }
  for(float x:{-2.792f,2.792f})bolt({x,2.36f,2.43f},.054f,x);
  meter({3.33f,2.31f,2.39f},.48f,needle);
  // Round mains switch with inset luminous annulus.
  m=p.moved({2.86f,3.49f,1.032f}).rx(-PI*.5f);
  disk({},.381f,.098f,dark);ring({0,0,.064f},.324f,.022f,brass);
  ring({0,0,.048f},.37f,.008f,iron);
  for(int i=0;i<32;i++){
   Pose old=m;m=m.rz(TAU*i/32);
   box({0,.361f,.052f},{.012f,.025f,.007f},iron);m=old;
  }
  disk(Z*(.11f-.062f*running),.263f,.12f,red);
  ring(Z*(.153f-.062f*running),.244f,.018f,red);
  ring(Z*(.177f-.062f*running),.145f,.018f,running>.04f?light:lid);
  m=save;
 }
