import {sheet,stroke,disk,dot,type C} from './pixels';
import {sin,cos,abs,round,clamp} from '../lab/math';

// Local pixel coordinates. Both mandibles hinge at (0,0), birds' feet
// pivot at the ankle, and the long flight feathers follow the shoulder.
const palette:Record<string,string>={
  k:'#100f19',a:'#191723',b:'#272231',c:'#383342',d:'#574854',e:'#82675e',
  f:'#362126',g:'#562c24',h:'#7e3925',i:'#a94927',j:'#c9652e',l:'#ea9140',
  m:'#936234',n:'#d6974d',o:'#efbd69',p:'#ffe19b',w:'#fff8df',
  u:'#275990',v:'#79c8ec'
};
const wing=[
'......kkkkk','....kkbbbcck','...kbcddcccbk','..kbcddccabbk',
'..kbccbbaabbk','.kbcbbabccbak','.kbbabcccbaak','kbbabccbaakk',
'kbaacbbabbbk','kabbbabccbak','kbbbaccbaak','kbaacbbaakk',
'kaabbbbabbk','kabbbaabbak','kabbaabcak','kaaaabbak',
'kaakbbakk','kakbaakk','kkkaak','..kkk'];
const brow=[
'..........k...........kk','......k..ak....k....kka...k',
'...k..bkaakkk.ak..kkab...ak','...ka.kbbbaakkakkkaab..kka',
'...kbkaabcccbabaaabbaakkbaak...k','k..aabbabbccbbbabbaababaabkkkkk',
'.kkaaabbaabbbbaabaaaabbbbaaak','..kbaaaabbbaaaakaaabaaaaabbbak',
'..kabbbaaaaaaaakkkaaaabbbaaabbakk','kkabaabaaaaakkkkkkkaaaabaaabaaaaakk',
'.kaaaaaaakkkkkkkkkkkkaaaaaaakkk','kaabaaaakkkaaaakkkkaakkaaaaabbak',
'kkkaakaakkakkkakkkkaakkkkaaakkkk','..kkkaaakk.kk.kkk..kk.kkkaakk',
'...kk.kk.................kk.k'];
const lower=[
'kkk','kggfffkkkk','kfhggghhggffffkkkk',
'kfhihhhhhgggggffffkkkkk','kghhiihhhgggggggfffaakkkk',
'.kghhihhiihhhggggggffaabakk','..kgghhhhihihihhhggggfaabakk',
'...kfgghhhiihhhhhiihggffabbakk','.....kffgghhhhhggghhihggfaaaak',
'.......kkffggghhhggggghhgffaaak','..........kkkffffgggggggggfaabk',
'.............kkkkkffffggggffaaak','..................kkkkkffffaakk',
'.......................kkkkkk'];
const upper=[
'.....kkkkkkkkkk','...kkffgggggggfkkkkk','..kfghihhiiiihgggggfkkk',
'.kfhijjjjijjjiiihhhgggfkk','kfgijjlljjjijjjjjiihhhgggkk',
'kfghijjjliijjjlljjjjjihhgggkk','kfghhijiijjjjijjjjjiijjiihhggkk',
'kfgghhiiiiiijjjiijjjjjjjihhfaaakk','kfffghhhiiiiiijjjijjjjiihgfabcdbak',
'.kkfffgggghhhiiihiiiijjhgfabbcccbak','...kkkkffffgghhhihhhihhgfabbabccbakk',
'.......kkkkffffggggghhggfaabaabbcaak','...........kkkkkffggggffaabaaaabcbakk',
'................kkkkffgffaaaaaabbcbak','...................kkkffffaaaaaabbcbak',
'......................kkkffaaaaaabcbak','.........................kkkaaaaabbcbk',
'............................kkkaaabbak','..............................kkaabbak',
'...............................kkaaabk','................................kkaabk',
'.................................kaabk','.................................kabbk',
'..................................kbak','..................................kkk'];
const web=[
'....kkkkkk','..kkmnooonkk','.kmoppppoonmk','knoooppnoooonk',
'kooonnommnooomk','kommmomkkkmonmk','kmkkkomk..kmonk',
'kk..kmnk...kmnk','....kkmk....kkk','.....kk'];
const socket=[
'...kkkkk','..kmmnmnk','.knooppomk','kmooopponk','knooppookk',
'knnoooomk','kmnnommk','.kmmmkk','..kkk'];
const pupil=['.kkk','kuvvk','kwukk','kukkv','.kvk'];
function grid(c:C,s:string[],x:number,y:number){
  for(let j=0;j<s.length;j++){
    const row=s[j];
    for(let i=0;i<row.length;){
      const ch=row[i],start=i++;
      while(row[i]===ch)i++;
      if(ch!=='.')dot(c,palette[ch],x+start,y+j,i-start);
    }
  }
}
function torso(c:C){
  // Half-width per scanline. A warm reflected edge on the belly.
  const widths=[5,9,12,14,15,16,17,18,18,19,19,19,19,19,19,19,19,19,19,18,18,18,17,17,16,15,14,13,11,10,8,6,3];
  widths.forEach((r,y)=>{
    const x=-r+(y<15?0:1);
    dot(c,palette.k,x,y,r*2);
    if(y===0||y===32)return;
    const light=round(2+(1-cos(y*.105))*3);
    dot(c,palette.b,x+1,y,r*2-2);
    if(y>4&&y<29)dot(c,palette.c,x+2,y,r*2-6);
    if(y<26)dot(c,palette.a,x+light,y,r*2-light-2);
    if(y>20&&y<31)dot(c,palette.d,x+round(r*.42),y,round(r*.51));
    if(y>24&&y<29)dot(c,palette.e,x+round(r*.57),y,3);
  });
}
function face(c:C,t:number,voice:number,look:number,back=false){
  disk(c,palette.k,0,0,18,14);disk(c,palette.a,-3,-4,14,10);
  // Clumps overlap the cheek silhouette. Tips move at different rates.
  for(let i=0;i<37;i++){
    const a=2.76+i*.108,dx=cos(a),dy=sin(a);
    const r=19+(i*19%9)+sin(t*3+i*.4)*1.6;
    const x=round(dx*r+sin(t*4+i)*1.2),y=round(dy*r*.87);
    stroke(c,i%5?palette.k:palette.b,dx*13,dy*9,x,y);
    stroke(c,palette.a,dx*13,dy*9,x*.81,y*.86,2);
  }
  grid(c,brow,-17,-19+round(sin(t*4)));
  if(back){
    for(let i=0;i<8;i++){
      const x=-16+i*4;
      stroke(c,i%2?palette.b:palette.a,x,-9,x+sin(t*5+i)*2,4+i%3,2);
    }
    return;
  }
  const blink=abs((t+.61)%3.52-1.6);
  for(const s of [-1,1]){
    c.save();c.translate(s<0?-5:7,s<0?-2:-3);c.scale(s<0?1:-1,1);
    grid(c,socket,-5,-4);
    if(blink<.105){
      dot(c,palette.g,-4,-2,8,4);dot(c,palette.k,-4,1,7);
    }else{
      grid(c,pupil,-2+s*look,-2);
      dot(c,palette.w,-1+s*look,-1,2,2);
      if(blink<.16)dot(c,palette.f,-4,-3,8,3);
    }
    c.restore();
  }
  c.save();c.translate(-9,6);
  c.save();c.translate(0,8);c.rotate(voice*.34);grid(c,lower,0,0);c.restore();
  c.rotate(-voice*.07);grid(c,upper,0,0);c.restore();
}

export type BirdMove='perch'|'speak'|'walk'|'fly'|'land'|'helm';
let layer:C|undefined;
export function skebob(c:C,x:number,y:number,t:number,mode:BirdMove='perch',direction=1,size=1){
  const g=layer??=sheet(104,96);
  g.clearRect(0,0,104,96);g.save();g.translate(49,83);
  const flying=mode==='fly',walk=mode==='walk',speak=mode==='speak';
  const gait=t*13,flutter=sin(t*19),step=walk?round(abs(sin(gait))*3):0;
  const bob=round(sin(t*3.1))+(flying?round(3*flutter):0)-step+(mode==='land'?3:0);
  const voice=speak?clamp(.39+.46*sin(t*19)+.21*sin(t*34)):0;
  function flap(s:number){
    g.save();g.translate(s*14,-33+bob);g.scale(-s,1);
    g.rotate(flying?1.34+.97*flutter:.17+(walk?.24*sin(gait)*s:.04*sin(t*4)));
    for(let i=0;i<4;i++){
      g.save();g.translate(i*2,9);g.rotate((i-2)*.24+(flying?.14*sin(t*19-.36*i):0));
      const len=flying?17-i:10-i;
      stroke(g,palette.k,0,0,-2,len,4);stroke(g,palette.b,0,2,-2,len-1,2);
      g.restore();
    }
    grid(g,wing,-4,-4);g.restore();
  }
  flap(1);
  for(const s of [1,-1]){
    const stride=walk?sin(gait)*s:0;
    const px=s*8+round(5*stride),py=(flying?-9:walk?-round(5*clamp(cos(gait)*s)):0)-8;
    stroke(g,palette.k,s*7,-18+bob,px,py,3);
    stroke(g,palette.n,s*7+1,-16+bob,px+1,py,1);
    g.save();g.translate(px,py);g.scale(s<0?1:-1,1);grid(g,web,-6,0);g.restore();
  }
  g.translate(0,bob);g.save();g.translate(-3,-45);torso(g);g.restore();
  g.save();g.translate(1+round(voice*2),-46+round(sin(t*2.7)-voice*2));
  g.rotate(.056*sin(t*2.5)+(walk?.07*cos(gait):0));face(g,t,voice,round(sin(t*1.65)),mode==='helm');g.restore();
  if(mode==='helm'){
    // High-visibility flotation vest, collar and reflective tape.
    disk(g,palette.k,0,-24,17,10);disk(g,'#e05220',0,-25,16,9);
    dot(g,'#f98b28',-14,-33,28,8);dot(g,'#ffe9a8',-13,-28,26,3);
    dot(g,palette.b,-14,-21,28,3);dot(g,palette.c,-2,-32,4,16);
  }
  g.translate(0,-bob);flap(-1);g.restore();
  c.save();c.imageSmoothingEnabled=false;c.translate(round(x),round(y));c.scale(direction*size,size);
  c.drawImage(g.canvas,-49,-83);c.restore();
}
