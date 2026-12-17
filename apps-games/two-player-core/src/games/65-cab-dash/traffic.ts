import type { Rng } from "@web-games/kit";
import { DOUBLE_ROW_CHANCE, FINISH, FIRST_ROW, LANES, ROW_GAP_MAX, ROW_GAP_MIN } from "./constants";
import type { TrafficRow } from "./types";

/**
 * The traffic for one race, from the round seed: a row every 30 to 60 m, each with one or two
 * cars (never three, so a lane is always free). Both seats drive the same layout.
 */
export const makeTraffic = (rng: Rng): readonly TrafficRow[] => {
  const rows: TrafficRow[] = [];
  let z = FIRST_ROW;
  while (z <= FINISH) {
    const free = rng.int(LANES);
    const lanes = Array.from({ length: LANES }, (_, lane) => lane).filter((lane) => lane !== free);
    const single = rng.chance(DOUBLE_ROW_CHANCE) ? null : (lanes[rng.int(lanes.length)] ?? 0);
    rows.push({ z, lanes: single === null ? lanes : [single] });
    z += rng.float(ROW_GAP_MIN, ROW_GAP_MAX);
  }
  return rows;
};
