import { RUNNER_DISTRICT_LENGTH, runnerDistrictIndex } from "./runner-districts.ts";

// Composition is fixed within a district, independent of the shuffled zone order.
// Each tuple is anchored to the running route's actual world coordinates.
export const RUNNER_NATURAL_LANDMARKS = [
  "garden-glasshouse", "garden-fountain", "garden-pergola", "garden-beds", "garden-gate",
  "pond-boathouse", "pond-teahouse", "pond-landing", "pond-willows", "pond-lantern",
  "forest-watchtower", "forest-cabin", "forest-timberline", "forest-sign", "forest-clearing",
  "pass-roadcut", "pass-lookout", "pass-hut", "pass-runnel", "pass-cairn",
] as const;

type LandmarkName = typeof RUNNER_NATURAL_LANDMARKS[number];
type LandmarkPlacement = readonly [at: number, x: number, name: LandmarkName, height: number, depth: number];
const layouts: Partial<Record<number, readonly LandmarkPlacement[]>> = {
  7: [ // From the gatehouse, past the formal gardens, to the glasshouse meadow.
    [20, -243, "garden-gate", 160, 5], [61, 305, "garden-beds", 60, 10],
    [92, -285, "garden-fountain", 156, 16], [139, 345, "garden-pergola", 177, 14],
    [186, -304, "garden-beds", 60, 12], [235, 460, "garden-glasshouse", 278, 19],
    [289, 330, "garden-beds", 60, 10], [350, -330, "garden-pergola", 177, 14],
    [397, 264, "garden-gate", 160, 5],
  ],
  8: [ // Three landings, a covered landing, then a soft reed-and-willow shore.
    [13, -282, "pond-landing", 92, 14], [21, 223, "pond-lantern", 130, 4],
    [64, -368, "pond-boathouse", 238, 21], [107, 278, "pond-willows", 218, 9],
    [153, -282, "pond-landing", 92, 14], [211, 376, "pond-teahouse", 255, 18],
    [256, -307, "pond-willows", 218, 9], [308, 263, "pond-landing", 92, 14],
    [346, -283, "pond-lantern", 130, 4], [395, 223, "pond-lantern", 130, 4],
  ],
  10: [ // A trailhead, a ranger's yard, then denser stands and a fire tower clearing.
    [24, 200, "forest-sign", 117, 5], [71, -413, "forest-cabin", 220, 17],
    [114, -274, "forest-timberline", 110, 12], [158, 300, "forest-clearing", 85, 10],
    [225, 568, "forest-watchtower", 482, 16], [271, 347, "forest-timberline", 110, 14],
    [322, -303, "forest-clearing", 85, 12], [392, -215, "forest-sign", 117, 5],
  ],
  11: [ // A single road cut climbs visually to the turnout and the pass shelter.
    [27, -221, "pass-cairn", 109, 6], [67, 375, "pass-roadcut", 329, 15],
    [111, -320, "pass-runnel", 315, 14], [170, 303, "pass-lookout", 126, 12],
    [232, -443, "pass-hut", 223, 19], [276, -309, "pass-cairn", 109, 6],
    [327, 337, "pass-runnel", 315, 14], [383, -375, "pass-roadcut", 329, 15],
  ],
};

export const runnerNaturalVariant = (name: LandmarkName) => RUNNER_NATURAL_LANDMARKS.indexOf(name);
export function isRunnerNaturalScenery(kind: string) {
  return kind === "nature-landmark" || kind === "pine" || kind === "pine-grove" || kind === "cliff";
}
export function runnerNaturalIcon(kind: string, variant: number) {
  if (kind !== "nature-landmark") return false;
  const name = RUNNER_NATURAL_LANDMARKS[variant];
  return name === "garden-glasshouse" || name === "pond-teahouse" || name === "forest-watchtower" || name === "pass-hut";
}
export function runnerNaturalSprite(kind: string, variant: number): string | undefined {
  if (kind === "nature-landmark") return `nature-${RUNNER_NATURAL_LANDMARKS[variant]}`;
  if (kind === "pine" || kind === "pine-grove" || kind === "cliff") return `${kind}-${variant % 3}`;
}

/** A short generation window can straddle two shuffled districts. Visit both
 * segments and emit only members whose world z is in this half-open interval. */
export function runnerNaturalLandmarksBetween(from: number, to: number, seed: number, emit: (district: number, z: number, x: number, variant: number, height: number, depth: number) => void) {
  for (let start = Math.floor(from / RUNNER_DISTRICT_LENGTH) * RUNNER_DISTRICT_LENGTH; start < to; start += RUNNER_DISTRICT_LENGTH) {
    const district = runnerDistrictIndex(start, seed), layout = layouts[district];
    if (!layout) continue;
    for (const [at, x, name, height, depth] of layout) {
      const z = start + at;
      if (z >= from && z < to) emit(district, z, x, runnerNaturalVariant(name), height, depth);
    }
  }
}

/** Openings in the near tree line correspond to real yards and shore access.
 * The more distant canopy remains continuous behind every clearing. */
export function runnerNaturalClearing(district: number, at: number, side: number) {
  if (district === 7) return side < 0 ? (at >= 50 && at <= 115) || at >= 324 : at >= 113 && at <= 302;
  if (district === 8) return side < 0 ? at <= 92 || (at >= 130 && at <= 173) : (at >= 172 && at <= 246) || (at >= 286 && at <= 329);
  if (district === 10) return side < 0 ? at >= 49 && at <= 128 : at >= 150 && at <= 252;
  if (district === 11) return side < 0 ? (at >= 89 && at <= 130) || (at >= 200 && at <= 260) : (at >= 44 && at <= 85) || (at >= 138 && at <= 191) || (at >= 301 && at <= 352);
  return false;
}

/** Projected shore outside the racing lanes. Quantized widths keep the edge
 * broken like a pixel shore but agree where the terrain slices join. */
export function runnerPondShoreWidth(distance: number, side: number) {
  const at = ((distance % RUNNER_DISTRICT_LENGTH) + RUNNER_DISTRICT_LENGTH) % RUNNER_DISTRICT_LENGTH;
  return 4 * Math.round((285 + 43 * Math.sin(at / 52 + side * 1.18) + 32 * Math.cos(at / 31 + side * 0.81)) / 4);
}
