/*! Three.js
The MIT License

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
import {BoxGeometry,BufferGeometry,Float32BufferAttribute,Color,Mesh,MeshStandardMaterial,
  AmbientLight,DirectionalLight,Scene,OrthographicCamera,WebGLRenderer} from 'three';
import type {Lifeboat} from './lifeboat';
import type {C} from '../island/pixels';

// A single vertex-coloured mesh, rendered at the actual pixel-art resolution.
function build(){
  const scene=new Scene(),camera=new OrthographicCamera(-50,50,50,-50,.1,350);
  camera.position.set(0,82,127);camera.lookAt(0,0,0);
  const renderer=new WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});
  renderer.setSize(100,100,false);
  const cube=new BoxGeometry().toNonIndexed(),pos:number[]=[],norm:number[]=[],colors:number[]=[];
  function box(x:number,y:number,z:number,w:number,h:number,l:number,hex:number){
    const color=new Color(hex),p=cube.attributes.position,n=cube.attributes.normal;
    for(let i=0;i<p.count;i++){
      pos.push(x+p.getX(i)*w,y+p.getY(i)*h,z+p.getZ(i)*l);
      norm.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(color.r,color.g,color.b);
    }
  }
  const dark=0x17233b,red=0xe63822,white=0xfff0cc,steel=0x607790;
  for(let z=-34;z<=28;z+=2){
    const r=Math.round(16-Math.max(0,-z-10)**1.55*.098-Math.max(0,z-21)*.29);
    const up=Math.max(0,-z-15)*.29;
    box(0,up-2,z,2*r,7,2,dark);box(0,up+2,z,r*2-2,2,2,0x915237);
    for(const s of [-1,1]){
      box(s*(r-2),up+3,z,5,8,2,red);box(s*(r-2),up+7,z,5,2,2,white);
      box(s*r,up+2,z,1,2,2,0xff882c);
    }
    if(z< -11)box(0,up+6,z,r*2-6,3,2,0xf34a22);
  }
  for(const s of [-1,1]){
    for(const z of [-8,12,22])box(s*13,5,z,8,6,6,dark);
    box(s*12,12,-9,2,10,2,steel);box(s*12,17,-9,4,3,4,s>0?0x32ffb5:0xff3120);
    box(s*8,9,-9,2,8,3,white);box(s*6,5,11,11,4,5,0xa15434);
    box(s*7,6,21,11,4,4,0xd18c45);
  }
  box(0,8,-9,22,10,3,dark);box(0,13,-9,20,5,2,0x66c9de);
  box(0,16,-9,24,1,3,white);box(0,10,-7,7,3,2,0xffc654);
  box(0,10,-23,10,5,6,dark);box(0,13,-24,8,3,4,0xffed95);
  for(const s of [-1,1]){
    box(s*14,7,16,3,4,18,red);
    box(s*14,10,16,2,2,20,white);
    box(s*10,8,25,5,5,4,0xff8421);
    box(s*11,9,26,2,2,5,white);
  }
  box(0,4,28,28,7,3,red);box(0,8,28,28,2,3,white);
  box(0,5,32,12,14,9,dark);box(0,12,32,10,2,8,steel);
  for(let i=0;i<3;i++)box(0,5+i*2,37,8,1,1,steel);
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(pos,3));
  mesh.setAttribute('normal',new Float32BufferAttribute(norm,3));
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3));
  const hull=new Mesh(mesh,new MeshStandardMaterial({vertexColors:true,roughness:.7}));
  const key=new DirectionalLight(0xffe6c6,2.6),rim=new DirectionalLight(0x66cbff,2);
  key.position.set(-5,9,3);rim.position.set(4,2,-7);
  scene.add(new AmbientLight(0xb8c7ff,1.12),key,rim,hull);
  return (g:C,b:Lifeboat,flash:number)=>{
    hull.rotation.set(b.pitch,-b.yaw,b.roll,'YXZ');rim.intensity=2+flash*6;
    renderer.render(scene,camera);g.drawImage(renderer.domElement,-50,-50);
  };
}
let paint:ReturnType<typeof build>|null|undefined;
export function launch3d(g:C,b:Lifeboat,flash:number){
  if(paint===undefined)try{paint=build()}catch{paint=null}
  paint?.(g,b,flash);return !!paint;
}
