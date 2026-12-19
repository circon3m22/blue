import { RUNNER_DISTRICT_LENGTH } from "./runner-districts.ts";
import type { RunnerObject } from "./runner-engine.ts";
import { runnerRollObstacle } from "./runner-surfaces.ts";
import { RUNNER_PORT_GANTRY, RUNNER_PORT_PALLET } from "./runner-port-course.ts";

type Obstacle = Readonly<Pick<RunnerObject, "kind" | "height" | "depth"> & { variant?: number }>;
type Fork = readonly [Obstacle, Obstacle];
type Choreography = readonly [Fork, Fork, Fork];

// Shapes are the telegraph: low face = jump, open feet = slide, full stack = change lanes.
// Forks consume the two obstacle slots in an existing optional row. Never insert an
// object, move the coin route or call the seeded random stream while directing a scene.
const fence = { kind: "fence", height: 56, depth: 3 } as const;
const divider = { kind: "barrier", height: 38, depth: 6, variant: 1 } as const;
const planter = { kind: "barrier", height: 39, depth: 6, variant: 5 } as const;
const awning = { kind: "arch", height: 104, depth: 0 } as const;
const crates = { kind: "cargo", height: 102, depth: 8, variant: 0 } as const;
const marketCart = { kind: "cargo", height: 102, depth: 8, variant: 4 } as const;
const container = { kind: "cargo", height: 102, depth: 8, variant: 7 } as const;
const officeStack = { kind: "cargo", height: 102, depth: 8 } as const;
const carRoof = { kind: "car", height: 62, depth: 18 } as const;
const hedge = { kind: "hedge", height: 52, depth: 18 } as const;
const thorn = { kind: "thorn", height: 44, depth: 6 } as const;
const log = { kind: "fallen-log", height: 36, depth: 6 } as const;
const branch = { kind: "snag-arch", height: 104, depth: 0 } as const;
const rubble = { kind: "rockfall", height: 44, depth: 6 } as const;
const stone = { kind: "stone-arch", height: 104, depth: 0 } as const;
const timber = { kind: "timber-stack", height: 102, depth: 8 } as const;
const saw = { kind: "saw-beam", height: 104, depth: 0 } as const;

// Three beats between entry and exit: approach, interior junction, release.
// Pairs are ordered by the branch closest to the previously clear lane. Each
// district develops a different rhythm even though their order changes per seed.
export const RUNNER_FORKS: Readonly<Partial<Record<number, Choreography>>> = {
  0: [[divider, crates], [awning, divider], [divider, awning]],                  // street works / roof exit
  1: [[planter, marketCart], [awning, marketCart], [planter, awning]],           // stall deliveries / awnings
  2: [[fence, container], [RUNNER_PORT_GANTRY, container], [RUNNER_PORT_PALLET, RUNNER_PORT_GANTRY]],                // port loading gate / real pallet deck
  3: [[awning, crates], [carRoof, awning], [divider, awning]],                   // venue gantry / taxis
  4: [[divider, fence], [fence, awning], [carRoof, divider]],                    // maintenance lane / roof
  5: [[divider, awning], [awning, divider], [fence, awning]],                     // ducts / light gantry
  6: [[awning, marketCart], [fence, awning], [awning, fence]],                   // gate / tea stalls
  7: [[thorn, hedge], [hedge, awning], [awning, thorn]],                         // hedge-top lane / pergola
  9: [[fence, officeStack], [awning, fence], [fence, officeStack]],               // service court / lobby
  10: [[log, timber], [branch, log], [log, branch]],                             // fallen trunks / branches
  11: [[rubble, stone], [stone, timber], [rubble, stone]],                       // rockfall / stone arch
  12: [[saw, timber], [log, saw], [saw, log]],                                   // crosscut / log piles
};

export function runnerFork(district: number, z: number): Fork | undefined {
  const local = z % RUNNER_DISTRICT_LENGTH;
  // Long visual run-ins/outs around hard biome cuts, and the original city tutorial.
  if (local < 84 || local >= 374 || (district === 0 && z < 230)) return;
  return RUNNER_FORKS[district]?.[local < 175 ? 0 : local < 274 ? 1 : 2];
}

export function runnerHasSplitGate(z: number) {
  const local = z % RUNNER_DISTRICT_LENGTH;
  return z >= 2 * RUNNER_DISTRICT_LENGTH && local >= 170 && local <= 270;
}

export function directRunnerFork(
  objects: RunnerObject[], first: number, last: number, safeX: number, previousX: number,
  district: number, z: number, previousEnd: number, next: number, arrivalSpeed: number, mandatory: boolean, carsPermitted: boolean,
) {
  if (last - first !== (mandatory ? 3 : 2)) return;
  if (mandatory) {
    // Deeper in a run the main gate sometimes has a side bypass with a different
    // input. Teach the original full-width jump/slide first. The original coin
    // lane and at least one other lane retain their original action.
    if (!runnerHasSplitGate(z)) return;
    const choiceX = safeX === 0 ? (objects[first].variant % 2 ? objects[last - 1].x : objects[first].x) : 0;
    for (let i = first; i < last; i++) {
      const object = objects[i];
      if (object.x !== choiceX || object.z !== z || object.district !== district) continue;
      const shape = runnerRollObstacle(object.kind)
        ? district === 7 ? thorn : district === 11 ? rubble : district >= 10 ? log : fence
        : district === 10 ? branch : district === 11 ? stone : district === 12 ? saw : district === 2 ? RUNNER_PORT_GANTRY : awning;
      swapShape(object, shape);
      break;
    }
    return;
  }
  const fork = runnerFork(district, z);
  if (!fork) return;
  let near = objects[first], far = objects[first + 1];
  // No changing district-edge rows or staggered support chains. If a candidate
  // slot is missing (e.g. pooled object cap), retain the original simple row.
  if (near.z !== z || far.z !== z || near.district !== district || far.district !== district || near.x === safeX || far.x === safeX) return;
  if (Math.abs(far.x - previousX) < Math.abs(near.x - previousX)) [near, far] = [far, near];
  const maxApproachSpeed = arrivalSpeed * 1.4; // includes a held boost / turbo
  const edit = (object: RunnerObject, shape: Obstacle) => {
    // Wider hop-on branches get actual clear runways on either side. At tight
    // spacing use a narrow hop instead; the open lane is untouched either way.
    if (shape.kind === "car" && !carsPermitted) shape = divider;
    const maxHalf = Math.min(z - previousEnd - maxApproachSpeed * .24,
      next - z - 9 - maxApproachSpeed * .17);
    if (shape.kind === "platform") {
      const depth = Math.min(shape.depth, Math.floor(maxHalf) * 2);
      // A real short duckboard still works in the early, slower district; the
      // same projected footprint is used for both contact and artwork.
      shape = depth < 14 ? fence : { ...shape, depth };
    } else if ((shape.kind === "car" || shape.kind === "hedge") && shape.depth / 2 > maxHalf) {
      shape = shape.kind === "hedge" ? thorn : divider;
    }
    swapShape(object, shape);
  };
  edit(near, fork[0]);
  edit(far, fork[1]);
}

function swapShape(object: RunnerObject, shape: Obstacle) {
  object.kind = shape.kind;
  object.depth = shape.depth;
  object.height = shape.height;
  if (shape.variant !== undefined) object.variant = shape.variant;
}
