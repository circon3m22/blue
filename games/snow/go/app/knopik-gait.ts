export const KNOPIK_STRIDE=54;

// The lifted paw touches down as its cosine crosses zero from positive to
// negative. The other paw has a half-cycle phase offset.
export function knopikPawContact(distance:number){
  return Math.floor((distance-KNOPIK_STRIDE/4)/(KNOPIK_STRIDE/2));
}
