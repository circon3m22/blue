// The keeper cuts two bends, through the larches and across the tarn.
const STEP=48;
export const keeperTrails=[
  {x:680,ys:[1380,1418,1457,1486,1506,1530,1561,1604,1651,1698]},
  {x:4470,ys:[1090,1138,1185,1214,1233,1250,1260,1270,1277,1282,1285,1286,1284,1282,1276,1262,1245,1222,1202,1190,1186,1191,1200]},
] as const;
type Trail=typeof keeperTrails[number];
export const keeperEnd=(trail:Trail)=>trail.x+(trail.ys.length-1)*STEP;
export function keeperY(trail:Trail,x:number){
  const u=Math.max(0,Math.min(trail.ys.length-1,(x-trail.x)/STEP)),i=Math.min(trail.ys.length-2,Math.floor(u));
  return trail.ys[i]+(trail.ys[i+1]-trail.ys[i])*(u-i);
}
export function keeperPack(x:number,y:number){
  // Called for every new snow-physics cell; reject most of the world up front.
  if(x<680||y<1070||y>1710)return 0;
  const t=x<2000?keeperTrails[0]:keeperTrails[1],end=keeperEnd(t);
  if(x<=t.x||x>=end)return 0;
  const d=Math.abs(y-keeperY(t,x)),w=Math.max(0,Math.min(1,(40-d)/26));
  return w*w*(3-2*w)*Math.min(1,(x-t.x)/64,(end-x)/64);
}
