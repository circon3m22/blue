import {fade} from './shore.js'

// Only the southern coast receives the longer airborne haze/detail ramp.
// Named neighbours, teleports, collision and the island overview's single
// geometry submission are not moved or enlarged.
export function southernFlightReach(x,z){
 return fade((x-650)/330)*fade((1910-x)/325)*fade((z-1940)/410)
}
export function flightReachSettings(x,y,z,overview=false){
 const southern=southernFlightReach(x,z)
 return {
  southern,
  far:overview||southern>.015?32000:22000,
  fog:(.00023-.000042*southern)/(1+y*.0014),
  atlas:y>2100
 }
}
export function beachWalkFog(overhead,photo,port=false){
 // Retain the little island's warm dusk; reveal lower-contrast shapes at
 // a much larger distance rather than just moving an invisible clip plane.
 return port?(overhead?.0045:photo?.0031:.0068):(overhead?.00335:photo?.00175:.0033)
}
export function terrainReachLevel(distance,south=0){
 const blend=Math.max(0,Math.min(1,south))
 if(distance<240+45*blend)return 0
 if(distance<640+125*blend)return 1
 return distance<1550+310*blend?2:3
}
