#pragma once
#include "render.hpp"
constexpr C mint=0x539d98, body=0x267875, dark=0x163d43, black=0x12202b, lid=0xffe6b4, cream=0xffefcf, iron=STEEL|0x91aaac, brass=STEEL|0xe79e4a, red=0xe94925, gold=0xffb53d, light=EMIT|0xfff1aa, ink=LIQ|0x071323, green=EMIT|0x5affa8, paperMat=PAPER|0xfff6df;
struct Film:Mesh{
 Camera camera;
 float t;bool ending;
 void shot(V start,V finish,V from,V to,float u,float zoom=1,float aperture=.75f,float roll=0){
  camera.eye=mix(start,finish,u);camera.at=mix(from,to,u);camera.focal=zoom;
  camera.aperture=aperture;camera.roll=roll;
 }
 void bolt(V p,float r,float a=0){
  Pose save=m;m=m.moved(p).rz(a);
  disk({},r*1.18f,.008f,black,20);
  disk({},r,.024f,iron,24);
  ring(Z*.011f,r*.906f,r*.066f,iron,20);
  box(Z*.014f,{r*1.52f,r*.23f,.006f},black);
  m=save;
 }
 void cog(V center,float r,int teeth,float a,C color){
  Pose save=m;m=m.moved(center).rz(a);
  ring({},r*.795f,r*.115f,color,teeth*3);
  ring(Z*(r*.106f),r*.79f,r*.016f,color,teeth*3);
  for(int j=0;j<teeth;j++){
   box(Y*(r*.935f),{r*2.62f/teeth,r*.194f,r*.21f},color,r*.022f);
   m=m.rz(TAU/teeth);
  }
  for(int j=0;j<6;j++){
   box(Y*(r*.45f),{r*.155f,r*.69f,r*.143f},color,r*.03f);
   if(r>.4f){
    box({0,r*.507f,r*.07f},{r*.064f,r*.27f,r*.023f},color,r*.011f);
    disk({0,r*.79f,r*.117f},r*.038f,r*.018f,black,12);
    disk({0,r*.79f,r*.128f},r*.026f,r*.018f,color==iron?brass:iron,12);
   }
   m=m.rz(PI/3);
  }
  disk({},r*.31f,r*.26f,color,24);
  ring(Z*(r*.132f),r*.278f,r*.019f,color,32);
  disk(Z*(r*.07f),r*.19f,r*.24f,black,20);
  bolt(Z*(r*.195f),r*.143f,.6f);m=save;
 }
 void hero(V floor,float r,float squash,float grow,float eyes,float look,float yaw,float tilt,float tail,int small=0){
  Pose save=m;
  float H=r*squash,W=r/sqrtf(squash);
  m=m.moved(floor+Y*(H*.925f)).ry(yaw).rz(tilt);
  if(tail>.01f){
   rope(26,r*.078f*tail,ink,[&](float u){
    u*=tail;
    return V(.7f+1.74f*u-.19f*powf(u,7),-.17f+.3f*sinf(u*6+t*4)+.43f*u+.28f*powf(u,6),-.55f*u)*r;
   },12,.82f);
  }
  egg({},V(W,H,W*.94f),ink,48,grow);
  if(eyes>.005f){
   for(int i=0;i<(small?1:2);i++){
    float x=(small?0.f:i?.314f:-.314f)+look*.18f;
    float yy=.03f+.06f*sinf(t*3);
    float z=sqrtf(1-yy*yy-x*x);
    egg({x*W,yy*H,z*W*.932f},{W*(small?.19f:.132f),H*(small?.25f:.204f)*eyes,W*.064f},EMIT|0xfff9d6,24);
   }
  }
  m=save;
 }
 void pencil(V a,V b,C color){
  V d=(b-a).unit();
  tube(a,a+d*.12f,.004f,black,10,.037f);
  tube(a+d*.12f,a+d*.44f,.037f,0xffcf87,12,.098f);
  tube(a+d*.44f,b,.1f,color,6);
  tube(b,b+d*.19f,.104f,brass,16);
  tube(b+d*.19f,b+d*.39f,.094f,0xf46059,16);
 }
 void page(float z,float y){
  camera.sheetZ=z;box({0,y-.026f,z-3.1f},{4.76f,.05f,6.2f},paperMat,.015f);
 }
 #include "studio.hpp"
 #include "works.hpp"
 #include "story.hpp"
};
