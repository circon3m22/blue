// Port fixtures, brushwork, and moving signals. Reuse the game's actual pixel flora.
import {drawKordaStructure} from './structure-art';
import {drawBrackishPlant} from './land-art';
import {art} from '../lab/art';
import type {Atlas} from '../lab/batch';
type C=CanvasRenderingContext2D;
type P=number[][];
export const rect=(c:C,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
export function path(c:C,p:P,closed=false){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(closed)c.closePath();}
export function poly(c:C,color:string,p:P){path(c,p,true);c.fillStyle=color;c.fill();}
export function line(c:C,color:string,width:number,p:P){path(c,p);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
export function oval(c:C,color:string,x:number,y:number,rx:number,ry:number){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
let atlas:Map<string,{canvas:HTMLCanvasElement;ox:number;oy:number}>;
function sprite(c:C,key:string){
 if(!atlas){atlas=new Map();art({add:(id:string,w:number,h:number,ox:number,oy:number,draw:(c:C)=>void)=>{
 if(!/^(palm|green|stone|chair|board|parasol|towel|leaf|coconut)/.test(id))return;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const cc=canvas.getContext('2d');if(!cc)return;cc.translate(ox,oy);draw(cc);atlas.set(id,{canvas,ox,oy});
 }} as unknown as Atlas,false);}
 const a=atlas.get(key);if(a)c.drawImage(a.canvas,-a.ox,-a.oy,a.canvas.width,a.canvas.height);
}
export function fixture(c:C,kind:string,v:number,t:number,night:boolean){
 // Caller places local origin at ground x/y; project vertical shapes in screen proportions.
 c.lineJoin='round';c.lineCap='round';
 if(/^(palm|green|stone|chair|board|parasol|towel)$/.test(kind)){const k=v%(kind==='palm'?6:kind==='green'?12:4);
 if(kind==='palm')oval(c,'#374f4640',8,3,18,6);
 sprite(c,kind+k);
 if(kind==='palm'&&k<4){c.save();c.translate(k%2?27:-27,-(64+6*k));
 for(let j=0;j<12;j++){c.save();const side=j%2===0?1:-1;c.rotate(side*(-.62+j*.132)+Math.sin(t*1.63+j+k)*.025);const sz=.77+.22*Math.cos(j*2.7);c.scale(side*sz,sz);sprite(c,'leaf'+j%4);c.restore();}
 sprite(c,'coconut');c.restore();}
 return;}
 if(kind==='roots'||kind==='fern'){drawBrackishPlant(c,kind,v,t);return;}
 drawKordaStructure(c,kind,v,t,night);
}
