#pragma once
#include "math.hpp"
// Indexed surfaces in world space. The same geometry is seen by the sun and lens.
struct Vertex{V p,n;};
struct Tri{int a,b,c;C col;};
struct Mesh{
 Pose m;
 vector<Vertex> v;
 vector<Tri> f;
 void reset(){m=Pose{};v.clear();f.clear();}
 int count()const{return (int)v.size();}
 void add(V p,V n){v.push_back({m.pt(p),m.rot(n)});}
 void quad(int a,int b,int c,int d,C col){
  f.push_back({a,b,c,col});f.push_back({c,d,a,col});
 }
 void face(V a,V b,V c,V d,C col){
  V n=cross(b-a,c-a).unit();int k=count();add(a,n);add(b,n);add(c,n);add(d,n);quad(k,k+1,k+2,k+3,col);
 }
 template<class Fn>void grid(int w,int h,C col,Fn fn){
  int k=count();
  for(int j=0;j<=h;j++)for(int i=0;i<=w;i++){
    fn(i/(float)w,j/(float)h);
    if(i&&j){int a=k+j*(w+1)+i;quad(a-w-2,a-w-1,a,a-1,col);}
  }
 }
 void egg(V center,V r,C col,int seg=20,float taper=0){
  grid(seg,seg/2,col,[&](float i,float j){
   float a=TAU*i,b=(j-.5f)*PI,s=sinf(b),c=cosf(b),w=1-taper*s;
   V n(cosf(a)*c,s,sinf(a)*c);
   add(center+r*V(n.x*w,n.y,n.z*w),V(n.x/r.x,(s*w+c*c*taper)/r.y,n.z/r.z).unit());
  });
 }
 void box(V center,V dims,C color,float b=0){
  V d=dims*.5f;
  b=min(b,min(d.x,min(d.y,d.z))*.96f);
  for(int a=0;a<3;a++){
   V ax=a==0?X:a==1?Y:Z,ay=a==0?Y:a==1?Z:X,az=cross(ax,ay);
   float w=dot(d,ax),h=dot(d,ay),l=dot(d,az);
   for(int sign:{-1,1}){
    V n=az*(float)sign;
    if(b<=0){
     int k=count();
     for(int i=0;i<4;i++)add(center+n*l+ax*(i==0||i==3?-w:w)+ay*(i<2?-h:h),n);
     quad(k,k+1,k+2,k+3,color);
    }else{
     float xx[]={-w,-w+b,w-b,w},yy[]={-h,-h+b,h-b,h};
     int k=count();
     for(int j=0;j<4;j++)for(int i=0;i<4;i++){
      V u=ax*xx[max(1,min(2,i))]+ay*yy[max(1,min(2,j))]+n*(l-b);
      V norm=(ax*xx[i]+ay*yy[j]+n*l-u).unit();
      add(center+u+norm*b,norm);
      if(i*j){int z=k+i+j*4;quad(z-5,z-4,z,z-1,color);}
     }
    }
   }
  }
 }
 void tube(V a,V b,float radius,C col,int seg=12,float r2=-1,bool cap=true){
  if(r2<0)r2=radius;
  Pose fr=frame(a,b-a);
  int k=count();float slope=(radius-r2)/max((b-a).len(),.00001f);
  for(int i=0;i<=seg;i++){
   V n=fr.rot(polar(TAU*i/seg)),normal=(n+fr.z*slope).unit();
   add(a+n*radius,normal);add(b+n*r2,normal);
   if(cap){add(a+n*radius,-fr.z);add(b+n*r2,fr.z);}
   if(i){int h=count()-(cap?4:2),l=h-(cap?4:2);quad(l,l+1,h+1,h,col);
     if(i>1&&i<seg&&cap){f.push_back({k+2,l+2,h+2,col});f.push_back({k+3,h+3,l+3,col});}}
  }
 }
 void disk(V center,float r,float t,C col,int n=40){tube(center-Z*t*.5f,center+Z*t*.5f,r,col,n);}
 void ring(V center,float r,float b,C col,int seg=48){
  grid(seg,8,col,[&](float i,float j){
   V dir=polar(i*TAU),n=dir*cosf(TAU*j)+Z*sinf(TAU*j);
   add(center+dir*r+n*b,n);
  });
 }
 template<class Fn>void rope(int n,float r,C col,Fn fn,int sub=8,float taper=0){
  V prev=fn(0),last{};
  for(int i=0;i<=n;i++){
   V p=fn(float(i)/n),nxt=i==n?p:fn(float(i+1)/n);
   Pose fr=frame(p,nxt-prev);
   if(i){
    fr.y=cross(fr.z,last).unit();
    fr.x=cross(fr.y,fr.z);
   }
   for(int a=0;a<=sub;a++){
    V normal=fr.rot(polar(TAU*a/sub));add(p+normal*(r*(1-taper*i/n)),normal);
    int h=count()-1;
    if(i&&a)quad(h-sub-2,h-sub-1,h,h-1,col);
   }
   last=fr.x;prev=p;
  }
 }
 void arc(V a,V b,V c,float r,C col,int sub=16){rope(sub,r,col,[&](float u){return curve(a,b,c,u);});}
};
