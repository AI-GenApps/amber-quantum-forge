/**
 * Level tuning tool (run by hand, `bun scripts/tune-levels.ts [levelId]`): for every level it finds
 * the largest enemy-budget percentage (`pct` in the level spec) that the sweeping bot clears on 16
 * seeds, so the hand-written layouts stay winnable. The result is copied into the specs.
 */
import { playBot } from "../src/bots";
import { expectedLoadout } from "../src/economy";
import { levelSeed } from "../src/levels";
import { define } from "../src/levels/define";
import { SPECS1 } from "../src/levels/world1";
import { SPECS2 } from "../src/levels/world2";
import { SPECS3 } from "../src/levels/world3";
import { SPECS4 } from "../src/levels/world4";
import { EMPTY_LOADOUT } from "../src/loadout";

const all = [...SPECS1, ...SPECS2, ...SPECS3, ...SPECS4];
const only = process.argv[2] ? Number(process.argv[2]) : 0;
const extra = Array.from({ length: 15 }, (_, i) => (i + 1) * 7919);
for (const [id, spec] of all) {
  if (only && id !== only) continue;
  const lo = id <= 10 ? EMPTY_LOADOUT : expectedLoadout(id);
  let found = -1;
  for (let pct = 100; pct >= 30; pct -= 5) {
    const level = define(id, { ...spec, pct });
    let ok = true;
    let maxT = 0;
    const seeds = [levelSeed(id), ...extra];
    for (const s of seeds) {
      const b = playBot(level, lo, s, "sweep");
      if (b.status !== 1) {
        ok = false;
        break;
      }
      maxT = Math.max(maxT, b.endTick);
    }
    if (ok && maxT <= 8000) {
      found = pct;
      break;
    }
  }
  console.log(`${id}: pct ${found}`);
}
