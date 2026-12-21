// Both flight renderers read the same Float32 tree anchor and the same eye.
// Local top, orbit and photo do not opt into this range partition at all.
export function keepAuthoredCrownOriginal(eye,kind,x,y,z){
 const d=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2
 const r=kind<3?42:48
 return d<r*r
}
