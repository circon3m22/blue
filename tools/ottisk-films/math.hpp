#pragma once
#include <cmath>
#include <algorithm>
#include <vector>
#include <thread>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <atomic>
#include <string>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
using std::vector;
using std::min;
using std::max;
using C=uint32_t;
constexpr float PI=3.14159265f, TAU=2*PI;
constexpr C EMIT=0x1000000, STEEL=0x2000000, LIQ=0x3000000, PAPER=0x4000000, WOOD=0x5000000, WARM=0x6000000;
float sat(float v){return min(1.f,max(0.f,v));}
float sq(float v){return v*v;}
float ss(float l,float r,float x){float u=sat((x-l)/(r-l));return u*u*(3-2*u);}
float gate(float x,float a,float b,float w){return ss(a,a+w,x)*ss(b,b-w,x);}
float fract(float f){return f-floorf(f);}
float rand1(int x){uint32_t a=(uint32_t)x*0x6C8E9CF5u;a=(a^(a>>16))*0x30bc5b29u;return (a^(a>>16))*(1.f/4294967296.f);}
struct V{
 float x,y,z;
 constexpr V(float a=0,float b=0,float c=0):x(a),y(b),z(c){}
 V operator-()const{return {-x,-y,-z};}
 V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
 V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
 V operator*(V v)const{return {x*v.x,y*v.y,z*v.z};}
 V operator*(float f)const{return {x*f,y*f,z*f};}
 V operator/(float f)const{return *this*(1.f/f);}
 float len()const{return sqrtf(x*x+y*y+z*z);}
 V unit()const{return *this/sqrtf(x*x+y*y+z*z+1e-20f);}
};
constexpr V X(1),Y(0,1),Z(0,0,1);
V ball(float v){return {v,v,v};}
V rgb(C c){return {(float)((c>>16)&255),(float)((c>>8)&255),(float)(c&255)};}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
template<class T>T mix(T a,T b,float f){return a+(b-a)*f;}
V polar(float a,float r=1){return V(cosf(a)*r,sinf(a)*r);}
V curve(V a,V b,V c,float u){return mix(mix(a,b,u),mix(b,c,u),u);}
struct Pose{
 V o,x=X,y=Y,z=Z;
 V rot(V p)const{return x*p.x+y*p.y+z*p.z;}
 V pt(V p)const{return o+rot(p);}
 Pose moved(V v)const{return {pt(v),x,y,z};}
 Pose rz(float a)const{float c=cosf(a),s=sinf(a);return {o,x*c+y*s,y*c-x*s,z};}
 Pose rx(float a)const{float c=cosf(a),s=sinf(a);return {o,x,y*c+z*s,z*c-y*s};}
 Pose ry(float a)const{float c=cosf(a),s=sinf(a);return {o,x*c-z*s,y,z*c+x*s};}
};
Pose frame(V o,V axis){
 V n=axis.unit(),right=cross(fabsf(n.y)>.96f?Z:Y,n).unit();
 return {o,right,cross(n,right),n};
}
