// The keeper's old snowshoe tracks fork away from the straight walk twice.
// Each centreline was traced between the map's actual trunks, not generated
// anew at load. The two entrances fade into the surrounding drift.
const STEP=48;
export const keeperTrails=[
  {x:636,ys:[1260,1260,1260,1250,1240,1230,1220,1210,1200,1190,1190,1190,1190,1190,1190,1200,1210,1210,1210,1220,1230,1240,1240,1240,1240,1250,1260,1260,1260]},
  {x:4160,ys:[772,772,772,782,792,812,832,852,872,882,902,912,922,922,922,922,922,922,922,912,902,892,882,872,862,842,832,812,792,782,772,772,772]},
] as const;
type Trail=typeof keeperTrails[number];
export const keeperEnd=(trail:Trail)=>trail.x+(trail.ys.length-1)*STEP;
export function keeperY(trail:Trail,x:number){
  const u=Math.max(0,Math.min(trail.ys.length-1,(x-trail.x)/STEP)),i=Math.min(trail.ys.length-2,Math.floor(u));
  return trail.ys[i]+(trail.ys[i+1]-trail.ys[i])*(u-i);
}
export function keeperPack(x:number,y:number){
  // Called for every new snow-physics cell; reject most of the world up front.
  if(x<636||y<732||y>1303)return 0;
  const t=x<2130?keeperTrails[0]:keeperTrails[1],end=keeperEnd(t);
  if(x<=t.x||x>=end)return 0;
  const d=Math.abs(y-keeperY(t,x)),w=Math.max(0,Math.min(1,(40-d)/26));
  return w*w*(3-2*w)*Math.min(1,(x-t.x)/64,(end-x)/64);
}

// Waist-high orange surveying laths. The flag points towards the next turn;
// no permanent compass or quest panel obscures the snow.
export const winterWaymarks=[
  {x:664,y:1241,dir:'east'},{x:1204,y:1166,dir:'east'},{x:1910,y:1245,dir:'east'},
  {x:3440,y:1369,dir:'east'},{x:3713,y:1310,dir:'north'},{x:3720,y:845,dir:'east'},
  {x:4190,y:752,dir:'east'},{x:4690,y:892,dir:'east'},{x:5335,y:841,dir:'east'},
  {x:5765,y:741,dir:'east'},{x:6910,y:700,dir:'east'},{x:7761,y:638,dir:'north'},
] as const;
