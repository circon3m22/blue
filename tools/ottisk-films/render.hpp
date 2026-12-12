#pragma once
#include "mesh.hpp"
struct Camera {
 V eye={6,5,11},at={0,1.4f,0},sun={-.68f,1,.48f};
 float focal=1.05f,focus=0,aperture=0.36f,roll=0,shade=0,alert=0,fade=1,night=0;
 float sheetZ=0,press=10,draw=0,cut=0,clock=0;
 C bg=0x9bcbcf;
 bool ending=false;
};
struct Point{float x,y,z;V normal;};
struct Screen {
 int w,h,R;
 float focal,focus,span,step;
 Camera c;
 Pose lens,light;
 vector<float> depth,shadow,indirect;
 vector<V> normals,film,halfres,glow,glowPass;
 vector<C> mat;
 vector<Point> projected;
 vector<unsigned char> bytes;
 Screen(int W,int H):w(W),h(H),R(max(656,W)),depth(w*h),shadow(R*R),normals(w*h),film(w*h),halfres(w*h/4),mat(w*h),bytes(w*h*3){}
 template<bool sh>void tri(Point A,Point B,Point D,C col){
  int W=sh?R:w,H=sh?R:h;
  int x1=max(0,(int)ceilf(min(A.x,min(B.x,D.x)))),x2=min(W-1,(int)floorf(max(A.x,max(B.x,D.x))));
  int y1=max(0,(int)ceilf(min(A.y,min(B.y,D.y)))),y2=min(H-1,(int)floorf(max(A.y,max(B.y,D.y))));
  if(x2<x1||y2<y1)return;
  float u=B.x-A.x,v=B.y-A.y,q=D.x-A.x,r=D.y-A.y;
  float det=u*r-v*q;if(fabsf(det)<1e-6f)return;
  float a=r/det,b=-q/det,d=-v/det,e=u/det;

  float *z=sh?shadow.data():depth.data();
  for(int y=y1;y<=y2;y++){
   float dy=y-A.y;
   for(int x=x1;x<=x2;x++){
    float t0=(x-A.x)*a+dy*b,t1=(x-A.x)*d+dy*e;
    if(t0<-.00001f||t1<-.00001f||t0+t1>1.00001f)continue;
    int k=y*W+x;
    float val=A.z*(1-t0-t1)+t0*B.z+t1*D.z;
    if(val<=z[k])continue;
    z[k]=val;
    if(!sh){mat[k]=col;normals[k]=A.normal*(1-t0-t1)+B.normal*t0+D.normal*t1;}
   }
  }
 }
 Point project(Point p)const{
  float zi=1/p.z;return {w*.5f+p.x*zi*focal,h*.5f-p.y*zi*focal,zi,p.normal*zi};
 }
 void clipped(Point a,Point b,Point d,C col){
  Point src[4]={a,b,d,a},out[6];int n=0;
  for(int i=0;i<3;i++){
   auto p=src[i],q=src[i+1];bool l=p.z>.03f,r=q.z>.03f;
   if(l)out[n++]=project(p);
   if(l!=r){float t=(.03f-p.z)/(q.z-p.z);out[n++]=project({mix(p.x,q.x,t),mix(p.y,q.y,t),.03f,mix(p.normal,q.normal,t)});}
  }
  for(int i=2;i<n;i++)tri<false>(out[0],out[i-1],out[i],col);
 }
 void geometry(const Mesh& scene){
  focal=c.focal*w;focus=c.focus>0?c.focus:(c.at-c.eye).len();
  V forward=(c.at-c.eye).unit(),right=cross(forward,Y).unit();
  lens=Pose{c.eye,right,cross(right,forward),forward}.rz(c.roll);
  light=frame(c.at,c.sun);span=max(2.4f,focus/c.focal*1.35f);step=R/span;
  std::fill(depth.begin(),depth.end(),0);
  std::fill(shadow.begin(),shadow.end(),-1000);
  projected.resize(scene.v.size());
  for(int k=0;k<scene.count();k++){
   V q=scene.v[k].p-c.at;
   projected[k]={R*.5f+dot(q,light.x)*step,R*.5f+dot(q,light.y)*step,dot(q,light.z),{}};
  }
  for(auto t:scene.f)if((t.col>>24)!=1)tri<true>(projected[t.a],projected[t.b],projected[t.c],0);
  for(int k=0;k<scene.count();k++){
   V q=scene.v[k].p-c.eye;
   Point p{dot(q,lens.x),dot(q,lens.y),dot(q,lens.z),scene.v[k].n};
   projected[k]=p.z>.03f?project(p):Point{p.x,p.y,-100+p.z,p.normal};
  }
  for(auto t:scene.f){
   Point a=projected[t.a],b=projected[t.b],d=projected[t.c];
   if(min(a.z,min(b.z,d.z))>0){tri<false>(a,b,d,t.col);continue;}
   if(max(a.z,max(b.z,d.z))<=0)continue;
   auto un=[&](Point p)->Point{
     if(p.z<0){p.z+=100;return p;}
     return {(p.x-w*.5f)/(focal*p.z),(h*.5f-p.y)/(focal*p.z),1/p.z,p.normal/p.z};
   };
   clipped(un(a),un(b),un(d),t.col);
  }
 }
 float sunlit(V p,float bias)const{
  V q=p-c.at;
  float x=R*.5f+dot(q,light.x)*step,y=R*.5f+dot(q,light.y)*step;
  if(x<2||y<2||x>=R-2||y>=R-2)return 1;
  int i=int(x),j=int(y),k=j*R+i;
  float z=dot(q,light.z),b=bias*.7f/step;
  float dep=shadow[k]-z;
  if(dep<-2*b)return 1;
  float spanZ=0,occ=0;
  if(i<14||j<14||i>=R-14||j>=R-14)return dep>b?0:1;
  for(int id:{-2*R+3,2*R-3,3*R+2,-3*R-2}){
    float delta=shadow[k+id]-z;
    if(delta>b*1.6f){spanZ+=delta;occ++;}
  }
  float radius=occ>0?min(12.f,1.9f+spanZ*step*.061f/occ):1.9f;
  static const float os[][2]={{.17f,-.21f},{-.42f,.09f},{.4f,.31f},{-.09f,-.53f},{-.34f,.49f},{.61f,-.17f},{-.66f,-.28f},{.38f,.65f},{.18f,-.8f},{-.76f,.45f},{.92f,.23f},{-.51f,-.79f}};
  float sum=0;
  for(auto& v:os){
   float px=x+v[0]*radius,py=y+v[1]*radius;
   int ix=int(px),iy=int(py);
   float wx=px-ix,wy=py-iy;
   float th=z+b*max(1.f,.48f*radius);
   const float* s=&shadow[iy*R+ix];
   sum+=((s[0]<th)*(1-wx)+(s[1]<th)*wx)*(1-wy)+((s[R]<th)*(1-wx)+(s[R+1]<th)*wx)*wy;
  }
  return sum*(1.f/12);
 }
 // A broad occlusion pass complements the high resolution contact term.
 // Use true distances in camera space so the falloff follows the dolly.
 void bounce(){
  int W=(w+3)/4,H=(h+3)/4;
  indirect.resize(W*H);
  const int samples=32;
  V offsets[samples];
  for(int j=0;j<samples;j++)offsets[j]=polar(j*2.399963f,(.009f+.054f*sq(j/31.f))*w);
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){
   int x=i*4,y=j*4,k=y*w+x;
   indirect[j*W+i]=1;
   if(depth[k]<=0)continue;
   V n=normals[k].unit();
   float nx=dot(n,lens.x),ny=dot(n,lens.y),nz=dot(n,lens.z);
   float facing=((w*.5f-x)*nx+(y-h*.5f)*ny)/focal-nz;
   if(facing<0){nx=-nx;ny=-ny;facing=-facing;}
   float count=0;
   for(auto d:offsets){
    int ax=min(w-1,max(0,x+int(d.x))),ay=min(h-1,max(0,y+int(d.y)));
    if(ax==x&&ay==y)continue;
    float dz=focal*(depth[ay*w+ax]/depth[k]-1);
    float r2=sq(dz)+sq(float(ax-x))+sq(float(ay-y));
    float cosine=(dz*facing+nx*(ax-x)-ny*(ay-y))/sqrtf(r2);
    count+=max(0.f,cosine-.034f)*sat(1-r2*56.f/(w*w));
   }
   indirect[j*W+i]=max(.5f,1-count*(1.55f/samples));
  }
 }
 float ao(int k,int x,int y,float z,float dx,float dy,float nz)const{
  const int offsets[8][2]={{2,1},{-2,-1},{-1,4},{1,-4},{7,-4},{-7,4},{8,12},{-8,-12}};
  int W=(w+3)/4,H=(h+3)/4,i=x/4,j=y/4,i2=min(i+1,W-1),j2=min(j+1,H-1);
  float fx=(x%4)*.25f,fy=(y%4)*.25f;
  float soft=mix(mix(indirect[j*W+i],indirect[j*W+i2],fx),mix(indirect[j2*W+i],indirect[j2*W+i2],fx),fy);
  if(x<10||x>w-11||y<14||y>h-15)return soft;
  float count=0;
  for(auto &o:offsets){
   float zi=depth[k+o[0]+o[1]*w];
   float dz=(z*zi-1)*focal;
   float proj=dz*nz+dx*o[0]-dy*o[1];
   float r=dz*dz+float(o[0]*o[0]+o[1]*o[1]);
   count+=max(0.f,proj/sqrtf(r)-.08f)*sat(1-r*.00055f);
  }
  return soft*max(.48f,1-count*.143f);
 }
 V paper(V p,float z){
  float x=p.x,y=p.z-c.sheetZ;
  V bg(231,219,191);
  if(p.y<.05f||fabsf(x)>2.38f||y>.04f)return bg;
  float margin=ss(2.29f,2.25f,fabsf(x))*ss(-.06f,-.2f,y);
  float curve=.46f*sinf(y*2.35f+.42f)+.12f*sinf(y*4+x*2);
  float dist=sqrtf(sq((x-curve)*.8f)+.014f+sq(.14f*cosf(2.3f*x+1.55f*y)))+.034f*sinf(4*x-2*y);
  float u=dist*13;
  float line=fabsf(u-floorf(u+.5f));
  float aa=min(.42f,11*z/focal);
  float on=ss(.065f+aa,.026f-aa,line)*.63f;
  bg=mix(bg,V(186,211,172),ss(.57f,.62f,dist)*margin*.72f);
  bg=mix(bg,V(58,108,97),on*margin);
  float k=fract(y*10);
  if(fabsf(x-curve)<.018f&&k<.42f)bg=mix(bg,V(34,80,74),.86f*margin);
  if(fabsf(x)>2.19f&&fabsf(x)<2.21f)bg=mix(bg,V(205,80,41),margin);
  return bg;
 }

 V shade(int k,int x,int y,float grain){
  if(!depth[k])return rgb(c.bg);
  C id=mat[k],type=id>>24;
  if(type==1)return rgb(id)*(id==0x1fff6df?2.45f:id==0x1ffbf55?1.67f:1.28f);
  float z=1/depth[k];
  V ray=lens.z+lens.x*((x-w*.5f)/focal)-lens.y*((y-h*.5f)/focal);
  V p=c.eye+ray*z,n=normals[k].unit(),v=-ray.unit();
  float nv=dot(n,v);
  if(nv<0){n=-n;nv=-nv;}
  V base=rgb(id);
  V L=light.z;
  float nl=dot(n,L);
  float sun=nl>-.12f?sunlit(p,1.15f+min(6.f,1.f/(max(.03f,nl)))):0;
  float occ=ao(k,x,y,z,dot(n,lens.x),dot(n,lens.y),-dot(n,ray));
  float fres=1-sat(nv),edge=fres*fres*fres;
  bool metal=type==2,ink=type==3;
  V refl=n*(2*nv)-v;
  if(type==4){
   base=paper(p,z);
   base=base*(1+grain*.066f);
   // The platen and paper guides obstruct the warm desk fill.
   base=base*(.74f+.26f*ss(1.69f,2.77f,p.z));
  }
  if(type==5){
   float f=p.z*42+1.56f*sinf(p.x*1.5f+p.z)+sinf(p.x*.4f-p.z*18);
   base=base*(.93f+.039f*sinf(f)+.035f*cosf(f*3.1f)+.024f*cosf(f*7.7f)+grain*.048f);
   if(p.y<.03f){
    float foot=sq(max(0.f,fabsf(p.x)-3.4f))+sq(max(0.f,fabsf(p.z)-1.9f));
    float mug=sq(p.x+5.12f)+sq(p.z-2.79f),pot=sq(p.x-5.5f)+sq(p.z+.38f);
    float contact=.66f/(1+foot*2)+.61f/(1+mug*mug*1.94f)+.6f/(1+pot*pot);
    base=base*(1-contact);
   }
  }
  V warm=V(1.02f,.851f,.608f);
  V amb=mix(V(.27f,.236f,.272f),V(.54f,.616f,.69f),.5f+.5f*n.y);
  float fire=c.alert*sat(1-(p-V(.3f,1.65f,.4f)).len()*.23f);
  float lit=(.64f+.12f*float(metal))*max(0.f,nl)*sun;
  // Window mullions passing over the back of the desk.
  float pos=p.x+p.y*.89f+p.z*.42f;
  float stripe=ss(.36f,.04f,fabsf(fract(pos*.34f)*2-1));
  float desk=ss(1.25f,3.8f,fabsf(p.x));
  lit*=1-.62f*stripe*desk;
  float key=ss(-.4f,1.f,dot(n,V(-.76f,.38f,-.51f)));
  amb=amb+V(.15f,.139f,.084f)*key;
  // Warm bounce from the paper underneath the nozzle block, cool edge
  // light through the side vents. Fade the backplate into shadow.
  float cavity=ss(.43f,-2.36f,p.z)*ss(3.43f,2.82f,p.y);
  amb=amb*(1-.41f*cavity)+V(.28f,.212f,.157f)*sat(-n.y)*ss(2.16f,.45f,p.y);
  amb=amb+V(.029f,.101f,.167f)*(ss(.0f,1.f,n.x)*ss(-1.6f,2.f,p.x));
  V dl=V(-4.f,4.35f,.2f)-p;
  float pool=min(1.f,11.5f/(1+dot(dl,dl)))*sat(dot(n,dl.unit()));
  V lamp=V(.43f,.231f,.08f)*pool;
  if(c.night>.001f){
   V dl=V(-.14f,1.58f,c.sheetZ-1.42f)-p;
   float d2=dot(dl,dl);
   float through=gate(c.clock,26.1f,34.8f,.55f)*ss(.74f,.16f,fabsf(p.x));
   float pulse=.51f*ss(24.88f,25.39f,c.clock)+.76f*through;
   lamp=lamp+V(1,.43f,.089f)*(pulse*max(.21f,dot(n,dl.unit()))*.64f/(.499f+d2));
   if(type==4&&p.z>c.sheetZ-2.03f)lamp=lamp+V(1,.26f,.012f)*(through*.42f);
   warm=mix(warm,V(.43f,.65f,.97f),c.night);
   amb=mix(amb,amb*V(.34f,.49f,.81f),c.night);
  }
  V result=base*(amb+warm*lit+lamp+V(.58f,.065f,0)*fire);
  float soft=sat(dot(refl,L));
  float l4=sq(sq(soft)),l16=sq(sq(l4));
  float rim=ss(.6f,1.f,dot(refl,V(.74f,.35f,-.58f)));
  result=result+V(123,183,213)*(edge*(.08f+.42f*rim)+rim*(metal?.23f:.046f));
  if(!ink){
   result=result+warm*(sun*(l16*9+l16*l16*(metal?72:11)));
   float sheen=ss(.825f,.99f,dot(refl,V(-.71f,.49f,-.5f)));
   float spec=ss(.25f,.53f,refl.y)*ss(.74f,.51f,refl.y)*ss(.12f,-.2f,refl.x);
   if(metal){
    float brush=rand1(int((p.y+.051f*p.z)*1650));
    V alloyTint=mix(V(1,1,1),base/255,.49f);
    float stripe=ss(.27f,.32f,refl.y)*ss(.49f,.335f,refl.y);
    float scuff=sinf((p.x+.035f*p.z)*354.f+p.y*22.f)*.016f+(brush-.5f)*.096f;
    float band=ss(.09f,.012f,fabsf(refl.y+.28f+.17f*refl.x));
    result=result*(.84f+.23f*sinf(refl.y*8)+.07f*sinf(refl.x*11)+scuff)
      +alloyTint*(ss(.765f,.9f,refl.y)*105+sheen*225+spec*72+edge*52+stripe*87+band*51);
    result=result+V(22,52,68)*ss(.75f,.99f,dot(refl,V(.79f,.24f,.56f)));
   }else if(type!=4){
    float rough=(grain*.063f+.009f*sinf(375*p.x-94*p.z+368*p.y));
    float window=ss(.35f,.86f,refl.y)*ss(.94f,.81f,refl.y)*ss(-.06f,-.5f,refl.x);
    float band=ss(.17f,.005f,fabsf(refl.y-.32f+.22f*refl.x))*ss(-.22f,-.8f,refl.x);
    result=result*(1+rough)+V(1,.91f,.81f)*((sheen*57+edge*20+spec*11+window*32+band*21)*(1+rough*3));
   }
  }else{
   // Broad softboxes and a pane of sky reflected in the wet ink.
   float pane=ss(.52f,.97f,dot(refl,V(-.75f,.47f,.46f)));
   float strip=ss(.25f,.76f,refl.y)*ss(.96f,.86f,refl.y)*ss(.01f,-.52f,refl.x);
   float glint=ss(.989f,.995f,dot(refl,V(-.54f,.72f,.436f)));
   float panes=ss(.055f,.095f,fabsf(refl.z-.15f))*ss(.015f,.05f,fabsf(refl.y-.53f));
   float reflected=ss(.72f,.96f,dot(refl,V(-.8f,.55f,.2f)))*panes;
   result=result+V(34,62,90)*(pane*.88f+edge)+V(255,241,192)*(glint*1.24f+strip*.27f+reflected*.46f)+V(98,179,217)*(rim*.57f)+V(105,65,41)*(l16*l16);
  }
  if(type==4)result=result*(.94f-.06f*sun);
  if(type==4||type==5)result=result+ball(grain*5+.89f*sinf(p.x*182+p.z*401));
  float mist=ss(3.2f,11,z-focus)*.24f;
  return mix(result*occ,V(200,218,216),mist*(1-c.night));
 }

 static unsigned char tone(float x){
   if(x>221)x=221+(x-221)/(1+(x-221)/34);
   return (unsigned char)min(255.f,max(0.f,x+.5f));
 }
 void draw(const Mesh& scene,Camera camera){
  c=camera;geometry(scene);bounce();
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
   int k=y*w+x;film[k]=shade(k,x,y,rand1(k)-.5f);
   if((y&1)&&(x&1))halfres[(y/2)*(w/2)+x/2]=(film[k]+film[k-1]+film[k-w]+film[k-w-1])*.25f;
  }
  const int hw=w/2,hh=h/2;
  const int gw=(w+7)/8,gh=(h+7)/8;
  glow.assign(gw*gh,V{});glowPass.resize(gw*gh);
  for(int y=0;y<h;y+=2)for(int x=0;x<w;x+=2){
    V color=halfres[(y/2)*hw+x/2];
    float amount=ss(192,298,max(color.x,max(color.y,color.z)));
    int k=(y/8)*gw+(x/8);glow[k]=glow[k]+color*(amount/16);
  }
  const int radius=max(3,w/195);
  for(int j=0;j<2;j++)for(int y=0;y<gh;y++)for(int x=0;x<gw;x++){
    V s;
    for(int a=-radius;a<=radius;a++){
     int ix=j?x:max(0,min(gw-1,x+a)),iy=j?max(0,min(gh-1,y+a)):y;
     s=s+(j?glowPass:glow)[iy*gw+ix]*float(radius+1-abs(a));
    }
    (j?glow:glowPass)[y*gw+x]=s/float(sq(radius+1));
  }
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
   int k=y*w+x;
   float d=fabsf(depth[k]*focus-1.f);
   float blur=min(14.f,w*.008f*c.aperture*d);
   V color=film[k];
   if(blur>.5f){
    int l=x/2,m=y/2;
    V sum=halfres[m*hw+l];
    if(blur>1.15f){
     const int n=12;
     static const float kernel[n][2]={{.17f,-.22f},{-.42f,.09f},{.4f,.31f},{-.09f,-.53f},{-.34f,.49f},{.61f,-.17f},{-.66f,-.28f},{.38f,.65f},{.18f,-.8f},{-.76f,.45f},{.92f,.23f},{-.51f,-.79f}};
     for(auto& u:kernel){
      int a=min(hw-1,max(0,int(l+.5f+u[0]*blur))),b=min(hh-1,max(0,int(m+.5f+u[1]*blur)));
      sum=sum+halfres[b*hw+a];
     }
     sum=sum/13;
    }
    color=mix(color,sum,ss(.5f,1.8f,blur));
   }
   float xx=x/(float)w-.5f,yy=y/(float)h-.5f;
   float vig=1.036f-(.67f+c.shade)*(xx*xx+yy*yy);
   float u=max(0.f,x/8.f-.5f),f=max(0.f,y/8.f-.5f);
   int a=int(u),b=int(f),a2=min(gw-1,a+1),b2=min(gh-1,b+1);
   V mist=mix(mix(glow[b*gw+a],glow[b*gw+a2],u-a),mix(glow[b2*gw+a],glow[b2*gw+a2],u-a),f-b);
   color=(color-V(9,8,7))*1.063f+mist*(.125f+c.night*.155f)+V(6,7,10);
   V graded=(color*vig+V(1,2.2f,4.35f)+ball((rand1(k+10786)-.5f)*3.25f))*c.fade;
   bytes[k*3]=tone(graded.x);bytes[k*3+1]=tone(graded.y);bytes[k*3+2]=tone(graded.z);
  }
 }
};
