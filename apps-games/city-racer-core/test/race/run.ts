import cityJson from "../../content/maps/lower-manhattan.json";
import hudsonJson from "../../content/maps/lower-manhattan-hudson-run.json";
import seaportJson from "../../content/maps/lower-manhattan-seaport-dash.json";
import type { CityMap } from "../../src/map/format";
import { overlap } from "../../src/race/contact";
import { wrap } from "../../src/race/driver";
import type { PLAYERS } from "../../src/race/levels";
import { TRAFFIC_SHAPES } from "../../src/race/traffic";
import type { Difficulty } from "../../src/race/types";
import { RaceSim } from "../../src/sim";

export const city = cityJson as unknown as CityMap;
export const hudson = hudsonJson as unknown as CityMap;
export const seaport = seaportJson as unknown as CityMap;
const idle = { throttle: 0, steer: 0, handbrake: false, reset: false };

/** One race to the flag of everyone, with what went wrong on the way. */
export async function race(
  difficulty: Difficulty,
  who: keyof typeof PLAYERS | undefined,
  seed: number,
  map: CityMap = city,
) {
  const sim = await RaceSim.create(map, { mode: "race", difficulty, seed, laps: 3 });
  const pilot = who ? sim.script(who) : undefined;
  const { track } = sim;
  const costs: number[] = [];
  const resets: Record<string, number> = {};
  const slow: Record<string, number> = {};
  const stuck: Record<string, number> = {};
  let outside = 0;
  let spacing = Number.POSITIVE_INFINITY;
  let overlapping = 0;
  const overlaps = new Map<string, number>();
  let contacts = 0;
  const done = () => {
    const { standings } = sim.state();
    return standings.every((s) => s.finished !== undefined || (!who && s.id === "player"));
  };
  for (let n = 0; !done() && n < 60 * 420; n++) {
    const input = pilot ? { ...pilot(), reset: false } : idle;
    const from = process.hrtime.bigint();
    sim.step(input);
    costs.push(Number(process.hrtime.bigint() - from) / 1e6);
    const state = sim.state();
    contacts += state.contacts.length;
    if (state.respawned) resets.player = (resets.player ?? 0) + 1;
    const boxes: { id: string; box: Parameters<typeof overlap>[0] }[] = [];
    for (const r of state.rivals) {
      if (r.respawned) resets[r.id] = (resets[r.id] ?? 0) + 1;
      // From three seconds after GO, and until it has finished.
      const home = state.standings.find((s) => s.id === r.id)?.finished !== undefined;
      slow[r.id] = n > 360 && !home && r.car.speedKmh < 8 ? (slow[r.id] ?? 0) + 1 / 60 : 0;
      stuck[r.id] = Math.max(stuck[r.id] ?? 0, slow[r.id] ?? 0);
      const p = track.locate(r.car.position.x, r.car.position.z);
      outside = Math.max(outside, p.offset - p.right, -p.left - p.offset);
    }
    const p = state.position;
    outside = Math.max(outside, p.offset - p.right, -p.left - p.offset);
    const cars = [{ id: "player", car: state.car, ghost: false }, ...state.rivals];
    for (const c of cars) {
      if (c.ghost) continue;
      const { x, y, z, w } = c.car.rotation;
      const fx = 2 * (x * z + w * y);
      const fz = 1 - 2 * (x * x + y * y);
      const size = Math.sqrt(fx * fx + fz * fz);
      const box = {
        x: c.car.position.x,
        z: c.car.position.z,
        fx: fx / size,
        fz: fz / size,
        halfWidth: 0.9,
        halfLength: 2.15,
        vx: 0,
        vz: 0,
        w: 0,
        mass: 1,
      };
      boxes.push({ id: c.id, box });
    }
    for (const [i, v] of state.traffic.entries()) {
      const shape = TRAFFIC_SHAPES[v.kind];
      boxes.push({
        id: `t${i}`,
        box: { ...v, halfWidth: shape.halfWidth, halfLength: shape.halfLength, vx: 0, vz: 0, w: 0 },
      } as never);
    }
    // A player reset turns the car into a ghost that the state does not name.
    const ghostPlayer = (resets.player ?? 0) > 0 && !who;
    for (let i = 0; i < cars.length && !ghostPlayer; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (!a || !b || a.id === b.id) continue;
        const key = `${a.id}/${b.id}`;
        const hit = overlap(a.box, b.box);
        const time = hit && hit.depth > 0.2 ? (overlaps.get(key) ?? 0) + 1 / 60 : 0;
        overlaps.set(key, time);
        overlapping = Math.max(overlapping, time);
      }
    const along = state.traffic.map((v) => track.locate(v.x, v.z).along);
    for (const [i, a] of along.entries())
      for (const b of along.slice(i + 1))
        spacing = Math.min(spacing, Math.abs(wrap(b - a, track.length)));
  }
  costs.sort((a, b) => a - b);
  const state = sim.state();
  const result = {
    standings: state.standings,
    place: state.standings.find((s) => s.id === "player")?.place ?? 0,
    behindWinner:
      (state.standings.find((s) => s.id === "player")?.finished ?? Number.NaN) -
      (state.standings[0]?.finished ?? Number.NaN),
    resets,
    stuck: Math.max(0, ...Object.values(stuck)),
    outside,
    spacing,
    overlapping,
    contacts,
    median: costs[costs.length >> 1] as number,
    p95: costs[Math.floor(costs.length * 0.95)] as number,
    hash: sim.hash(),
  };
  sim.dispose();
  return result;
}
