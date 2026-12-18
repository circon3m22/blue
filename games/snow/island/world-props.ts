// Port fixtures, brushwork, and moving signals. Reuse the game's actual pixel flora.
import {art} from '../lab/art';
import type {Atlas} from '../lab/batch';
type C=CanvasRenderingContext2D;
type P=number[][];
export const rect=(c:C,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
export function path(c:C,p:P,closed=false){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(closed)c.closePath();}
export function poly(c:C,color:string,p:P){path(c,p,true);c.fillStyle=color;c.fill();}
export function line(c:C,color:string,width:number,p:P){path(c,p);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
export function oval(c:C,color:string,x:number,y:number,rx:number,ry:number){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
const bark='#5a4839',dark='#284447',wood='#956d4a',sun='#ecc99a';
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
 const tick=t+(v%19)*.32;
 const flag=(x:number,y:number,col:string)=>{line(c,bark,3,[[x,y],[x,y-48]]);poly(c,col,[[x,y-46],[x+19,y-46+Math.sin(tick*2)*4],[x+34,y-39+Math.cos(tick*2)*5],[x+17,y-33],[x,y-35]]);};
 const post=(x:number,y:number)=>{rect(c,bark,x-3,y-12,7,18);rect(c,'#e3b57d',x-3,y-12,2,12);};
 if(kind==='roots'){
 for(const x of [-34,-20,17,33]){line(c,'#463f32',5,[[0,-30],[x*.65,-18],[x,1]]);line(c,'#ae8051',2,[[0,-30],[x*.65,-20],[x,0]]);}
 rect(c,'#6d5641',-5,-46,10,26);for(let n=0;n<13;n++){const x=Math.sin(n*2.4)*23,y=-44-Math.cos(n*1.1)*12;oval(c,n%3?'#285d41':'#537e45',x,y,15,12);oval(c,n%3?'#5a8952':'#9daf65',x-3,y-5,10,5);}return;}
 if(kind==='fern'){
 for(let j=0;j<12;j++){const a=j/12*6.28,dx=Math.cos(a)*15,dy=Math.sin(a)*9;poly(c,j%2?'#6c9352':'#415f45',[[0,0],[dx*.45,dy*.4-8],[dx,dy-9],[dx*.7,dy*.6-3]]);}return;}
 if(kind==='house'||kind==='workshop'||kind==='saltshed'||kind==='booth'){
 const w=kind==='workshop'?112:kind==='booth'?49:76,h=kind==='saltshed'?31:43,metal=kind==='saltshed',wall=['#d9b779','#add3bf','#c59066'][v%3],roof=['#a14f39','#497878','#b88e59','#466b82'][v%4];
 oval(c,'#394e4b46',11,4,w*.66,11);for(const x of [-w*.42,w*.42])post(x,2);
 poly(c,bark,[[-w*.53,-2],[w*.45,-2],[w*.58,-12],[-w*.45,-12]]);
 rect(c,wall,-w/2,-h,w,h-6);poly(c,'#846848',[[w/2,-h],[w/2+12,-h-9],[w/2+12,-14],[w/2,-6]]);
 for(let x=-w*.45;x<w*.45;x+=9)rect(c,'#574d3924',x,-h,2,h-6);
 rect(c,dark,-w*.22,-h+13,13,h-19);rect(c,'#b3cdc1',w*.08,-h+10,18,14);rect(c,dark,w*.08+8,-h+10,2,14);
 poly(c,roof,[[-w*.59,-h],[w*.52,-h],[w*.7,-h-14],[w*.20,-h-29],[-w*.30,-h-29]]);
 for(let x=-w*.28;x<w*.21;x+=7)line(c,'#fff4cd42',2,[[x,-h-26],[x-w*.25,-h-2]]);
 line(c,metal?'#e1ddc2':'#e3c88d',3,[[-w*.59,-h],[w*.53,-h]]);line(c,'#654c3d',3,[[w*.53,-h],[w*.7,-h-14]]);
 if(kind==='workshop'){rect(c,'#455658',-40,-h+5,73,9);rect(c,'#f3d577',-35,-h+8,63,2);flag(-w*.5,0,'#e3ad47');}
 if(kind==='booth'){rect(c,'#5d4140',-w*.56,-14,w*1.16,4);rect(c,'#efca6f',-5,-h-2,11,11);}
 return;}
 if(kind==='market'){for(const x of [-26,23])post(x,3);rect(c,'#604633',-32,-12,64,8);rect(c,'#be9156',-32,-14,64,3);for(let i=0;i<8;i++)oval(c,i%3?'#df9f44':'#8baa4b',-25+i*7,-18,4,4);
 for(const x of [-27,27])line(c,bark,3,[[x,0],[x,-50]]);
 for(let i=0;i<8;i++){const x=-34+i*8;poly(c,i%2?'#eac48f':'#a05040',[[x,-45],[x+8,-45],[x+13,-53],[x+5,-53]]);rect(c,i%2?'#f1dab0':'#b6614b',x,-45,8,7);}return;}
 if(kind==='tower'){oval(c,'#33464744',17,5,45,11);for(let j=0;j<4;j++){const y=-j*29,w=32-j*4,q=w-4;line(c,dark,5,[[-w,y],[-q,y-29],[q,y-29],[w,y]]);line(c,'#a16b4d',3,[[-w,y],[q,y-29]]);line(c,'#b78254',3,[[w,y],[-q,y-29]]);}
 rect(c,dark,-28,-125,56,8);rect(c,'#946d50',-19,-148,38,23);rect(c,night?'#ffe3a3':'#d6e7c9',-13,-145,26,17);
 for(const x of [-16,-5,9,16])rect(c,dark,x,-147,2,20);
 poly(c,'#a8593d',[[-28,-148],[0,-167],[28,-148]]);line(c,dark,3,[[0,-165],[0,-178]]);return;}
 if(kind==='gate'){for(const x of [-37,37]){rect(c,'#4e6666',x-6,-90,12,97);rect(c,'#b7b394',x-6,-90,4,95);}
 rect(c,dark,-48,-91,96,11);for(let x=-44;x<43;x+=14)poly(c,'#dbad50',[[x,-90],[x+7,-90],[x+2,-81],[x-5,-81]]);
 rect(c,'#6a7165',-6,-82,12,17);line(c,'#344e55',3,[[0,-65],[0,-44]]);return;}
 if(kind==='goal'){line(c,'#efe3bb',5,[[-27,0],[-27,-30],[26,-30],[26,1]]);line(c,'#9b8e73',2,[[26,-30],[41,-20],[41,5],[26,1]]);for(let x=-25;x<27;x+=8)line(c,'#d7cdb46b',1,[[x,-29],[x+11,-18],[x+12,1]]);return;}
 if(kind==='sleeve'){flag(0,0,'#e87f53');line(c,'#f0d7b3',3,[[14,-44],[12,-34]]);return;}
 if(kind==='beacon'){post(0,0);rect(c,'#4c635c',-4,-28,8,24);rect(c,'#efd890',-5,-34,10,8);if(night){oval(c,'#f9d69233',0,-30,15+2*Math.sin(tick),10);oval(c,'#fff2ae',0,-30,4,4);}return;}
 if(kind==='boat'||kind==='ferry'){const big=kind==='ferry';c.scale(big?2.1:1,big?1.6:1);c.translate(0,Math.sin(tick*1.8)*1.5);oval(c,'#214e5254',0,2,47,10);
 poly(c,'#284753',[[-48,-9],[38,-12],[49,-17],[38,0],[-28,3]]);poly(c,'#d2ac70',[[-48,-9],[-30,-17],[36,-19],[48,-17],[35,-10],[-27,-5]]);
 if(big){rect(c,'#e7d8b8',-24,-38,46,22);rect(c,'#b16946',-29,-41,57,4);for(let i=0;i<5;i++)rect(c,night?'#ffd88a':'#466771',-19+i*8,-33,5,8);rect(c,'#914d3b',10,-50,7,10);}
 else{rect(c,'#895c46',-23,-14,41,4);line(c,bark,2,[[-6,-15],[-23,-24]]);} return;}
 if(kind==='bench'){for(const x of [-18,17])post(x,0);rect(c,'#58847c',-24,-13,48,5);rect(c,'#b99051',-24,-20,48,5);return;}
 if(kind==='door'){line(c,bark,5,[[-10,1],[-10,-33],[10,-33],[10,0]]);rect(c,'#b6995f',-9,-30,14,26);rect(c,'#485c54',-7,-27,10,11);return;}
 if(kind==='buoy'){c.translate(0,Math.cos(tick*1.9)*2);oval(c,'#aff1dc69',0,2,13,4);poly(c,'#b46f44',[[-7,0],[-3,-15],[3,-15],[7,0]]);rect(c,'#f0dba2',-4,-10,8,4);return;}
 if(kind==='bollard'){post(0,0);oval(c,'#d1b188',0,-12,5,3);return;}
 if(kind==='bluff'){
 const cols=['#757d69','#9b9d81','#c8c8a9','#ddd4ad','#8e947c']; const n=6;
 const peak=[[-50,-10],[-40,-25],[-25,-33],[-2,-31],[9,-44],[29,-31],[47,-15],[52,-4],[28,4],[-14,6]];
 poly(c,cols[0],peak);poly(c,cols[2],[[-50,-10],[-39,-25],[-25,-33],[-2,-31],[9,-44],[18,-35],[11,-24],[-10,-16],[-26,-13]]);
 poly(c,cols[1],[[-26,-13],[-10,-16],[11,-24],[19,-35],[29,-31],[47,-15],[22,-14],[4,-3],[-15,5]]);
 poly(c,cols[3],[[-39,-25],[-25,-33],[-2,-31],[9,-44],[13,-41],[0,-26],[-23,-28]]);
 for(let i=0;i<n;i++){const x=-33+i*14;line(c,cols[i%2?1:4],2,[[x,-10-i%3*3],[x+5,-6],[x+5,-2]]);}return;}
 if(kind==='cairn'){for(let i=0;i<5;i++){const w=18-i*3,x=Math.sin(i*3+v)*3,y=-i*5;poly(c,i%2?'#a6ab95':'#848d83',[[x-w,y],[x-w*.6,y-5],[x+w*.48,y-6],[x+w,y-2],[x+w*.5,y+2],[x-w*.3,y+3]]);line(c,'#d7ccb0',1.8,[[x-w*.6,y-4],[x+w*.45,y-5]]);}return;}
 if(kind==='net'){line(c,bark,3,[[-26,0],[-26,-38]]);line(c,bark,3,[[25,0],[25,-41]]);line(c,sun,2,[[-26,-35],[-5,-31],[25,-38]]);
  for(let i=0;i<10;i++){const x=-23+i*5,y=-32+4*Math.sin(i/9*Math.PI);line(c,'#807553',1.3,[[x,y],[x+3,y+8],[x-1,y+15],[x+2,y+22]]);}
  for(let i=0;i<4;i++){const y=-30+i*6;line(c,'#aa956d',1.4,[[-23,y],[0,y+3],[23,y-3]]);}return;}
 if(kind==='wheel'||kind==='winch'){
 const high=kind==='wheel',h=high?25:11;rect(c,'#5c6e6c',-18,-7,36,9);rect(c,'#7f7561',-7,-h,14,h-3);
 c.save();c.translate(0,-h);c.rotate(Math.sin(t*.27+v)*.2);c.beginPath();c.arc(0,0,high?13:9,0,Math.PI*2);c.lineWidth=3.5;c.strokeStyle='#9b593d';c.stroke();for(let i=0;i<5;i++){const a=i*Math.PI*2/5;line(c,'#985d43',2,[[0,0],[Math.cos(a)*(high?12:9),Math.sin(a)*(high?12:9)]]);}oval(c,'#e1b572',0,0,3,3);c.restore();return;}
 if(kind==='crane'){
 oval(c,'#344e4839',8,3,35,7);rect(c,'#535e57',-8,-76,16,80);rect(c,'#a47d4f',-5,-74,4,73);
 line(c,'#715e48',5,[[-22,-77],[47,-99],[2,-73],[-20,-75]]);for(let i=0;i<5;i++){line(c,'#ba9b69',2,[[-11+i*10,-79-i*3],[-5+i*10,-78-i*4]]);}
 line(c,'#414e4a',2,[[44,-97],[44,-40],[40,-33],[36,-37]]);rect(c,'#b7a074',-13,-15,25,11);return;}
 if(kind==='buggy'){oval(c,'#2b453f60',1,4,26,11);
 for(const x of [-16,14])for(const y of [-12,7]){rect(c,'#313e42',x-5,y-3,10,7);rect(c,'#637476',x-3,y-1,6,3);}
 poly(c,'#975637',[[-21,-7],[12,-11],[25,-4],[23,6],[-19,8],[-24,0]]);poly(c,'#e6a14e',[[-18,-9],[12,-13],[24,-5],[8,-1],[-19,2]]);
 rect(c,'#3b4641',-11,-12,17,10);line(c,'#55584a',3,[[-14,-3],[-13,-18],[1,-19],[7,-5]]);line(c,'#ecd295',2,[[-13,-18],[1,-19],[6,-8]]);rect(c,'#e9d8a2',19,-5,5,4);return;}
}
