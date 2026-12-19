import type { RunnerObject } from "./runner-engine.ts";

/** Re-skin bounded scenery slots, never consuming the simulation's seeded RNG. */
export function runnerInfrastructureSprite(object: RunnerObject) {
  const {kind,district,variant,z,x}=object;
  if(kind==="boat")return `boat-${variant%3}`;
  if(district===4&&kind==="bridge-pylon") {
    const span=z%116<29;
    return span?(x<0?"bridge-pylon-west":"bridge-pylon-0"):`bridge-pylon-${1+(variant%3===0?1:0)}`;
  }
  if(district===12) {
    if(kind==="sawmill")return `sawmill-${variant%2}`;
    if(kind==="pine"&&variant<4)return `sawmill-yard-${variant%2}`;
  }
}

export function runnerInfrastructureX(object: RunnerObject) {
  if(object.district===12&&object.kind==="sawmill")return object.x*.86;
  return object.x;
}
