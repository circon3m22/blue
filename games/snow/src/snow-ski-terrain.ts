export type SlopeDetailKind='crust'|'powder'|'scree'|'berm'|'ribs';
type DetailPlacement=readonly [kind:SlopeDetailKind,x:number,y:number,width:number,length:number,lean:number,height:number];

const placements=[
  ['crust',-91,725,131,170,-.21,6],
  ['powder',150,1550,146,197,.25,17],
  ['scree',-154,2345,119,124,-.41,7],
  ['berm',93,3170,118,214,.34,21],
  ['ribs',-48,4880,127,178,.15,9],
  ['crust',-123,6090,128,171,-.27,5],
  ['scree',-196,6540,151,192,.27,9],
  ['berm',131,7325,145,205,-.31,23],
  ['powder',-124,7965,157,122,.54,14],
  ['ribs',175,8820,107,180,-.33,10],
  ['berm',-144,9620,138,246,.23,18],
  ['powder',139,10425,132,205,-.26,16],
  ['scree',-183,11360,142,158,-.19,7],
  ['crust',88,12150,165,207,.32,6],
  ['ribs',-94,12970,152,189,.47,8],
  ['berm',174,13820,137,231,-.43,20],
  ['powder',-153,14820,152,198,.19,19],
  ['ribs',141,15510,147,135,-.27,8],
  ['crust',-115,17345,161,212,-.19,5],
  ['scree',156,18730,145,161,.36,9],
] as const satisfies readonly DetailPlacement[];

type SlopeDetail={kind:SlopeDetailKind;x:number;y:number;width:number;length:number;lean:number;height:number;phase:number};
export const slopeDetails:SlopeDetail[]=placements.map(([kind,x,y,width,length,lean,height],i)=>({
  kind,x,y,width,length,lean,height,phase:i*2.39,
}));

const ROW=256;
const bands:SlopeDetail[][]=[];
for(const detail of slopeDetails){
  const first=Math.floor((detail.y-detail.length)/ROW),last=Math.floor((detail.y+detail.length)/ROW);
  for(let row=first;row<=last;row++)(bands[row]??=[]).push(detail);
}

export function detailAt(x:number,y:number){
  if(x<-440||x>445||y<550||y>18900)return undefined;
  const band=bands[Math.floor(y/ROW)];
  if(band){
    for(const detail of band){
      if(Math.abs(y-detail.y)<detail.length&&Math.abs(detailAcross(detail,x,y))<detail.width)return detail;
    }
  }
  return undefined;
}

export function detailAcross(detail:SlopeDetail,x:number,y:number){
  return x-detail.x-detail.lean*(y-detail.y);
}

export function detailWeight(detail:SlopeDetail,x:number,y:number){
  const u=detailAcross(detail,x,y)/detail.width,v=(y-detail.y)/detail.length;
  const ellipse=Math.max(0,1-u*u-v*v);
  return ellipse*ellipse;
}

export function detailRibs(detail:SlopeDetail,x:number,y:number){
  return .5+.5*Math.sin((y-detail.y)*.17+(x-detail.x)*.051+detail.phase);
}

export function detailHeight(detail:SlopeDetail,x:number,y:number,w:number){
  if(detail.kind==='berm'){
    const across=detailAcross(detail,x,y)/detail.width;
    return w*detail.height*(.44+Math.min(1,Math.abs(across)*2.8));
  }
  if(detail.kind==='ribs')return w*detail.height*detailRibs(detail,x,y)**2;
  if(detail.kind==='scree')return -w*detail.height*(.46+.33*detailRibs(detail,x,y));
  if(detail.kind==='crust')return -w*detail.height*.58;
  return w*detail.height;
}
