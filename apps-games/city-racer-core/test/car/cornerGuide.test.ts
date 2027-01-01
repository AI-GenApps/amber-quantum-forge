import { describe, expect, it } from "vitest";
import cityJson from "../../content/maps/lower-manhattan.json";
import { createAutopilot } from "../../src/car/autopilot";
import { type CornerCue, CornerGuide } from "../../src/car/cornerGuide";
import { RACER } from "../../src/car/spec";
import type { CityMap } from "../../src/map/format";
import { RaceSim } from "../../src/sim";
import { tightCorners } from "../../src/track/corners";

const map = cityJson as unknown as CityMap;

/** A person at the keyboard: whole presses in the corners, answering a sixth of a second late. */
async function lap(obey: boolean) {
  const sim = await RaceSim.create(map);
  const { track } = sim;
  const pilot = createAutopilot(track, RACER);
  const guide = new CornerGuide(track);
  const corners = tightCorners(track);
  const near = (along: number) =>
    corners.some((c) => (along - c.from + 40 + track.length) % track.length < 40 + c.length + 25);
  const late: { key: number; cue: CornerCue | undefined }[] = [];
  let wall = 0;
  let resets = 0;
  const said = new Set<string>();
  for (let i = 0; i < 60 * 120 && sim.state().lap.lap < 2; i++) {
    const { car, position } = sim.state();
    const wanted = pilot(car).steer;
    late.push({
      key: Math.abs(wanted) > 0.3 ? Math.sign(wanted) : 0,
      cue: guide.step(car, position),
    });
    if (late.length > 10) late.shift();
    const { key, cue } = late[0] as (typeof late)[number];
    if (cue) said.add(cue.action);
    const steer = near(position.along) ? key : wanted;
    sim.step({
      throttle: obey && cue?.action === "brake" ? -1 : 1,
      steer,
      handbrake: obey && cue?.action === "drift" && steer !== 0,
      reset: false,
    });
    const now = sim.state();
    if (now.hit > 3 && near(now.position.along)) wall += now.hit * 3.6;
    if (now.respawned) resets++;
  }
  return { wall, resets, said, time: sim.state().lap.last?.time ?? Number.NaN };
}

describe("corner guide", () => {
  it("finds the four sharp corners of Harbor Loop and which way they go", async () => {
    const sim = await RaceSim.create(map);
    expect(tightCorners(sim.track).map((c) => c.turn)).toEqual([-1, -1, 1, -1]);
  });

  it("gets a driver who does what it says round quicker and off the walls", async () => {
    const plain = await lap(false);
    const guided = await lap(true);
    expect(guided.said).toContain("brake");
    expect(guided.said).toContain("drift");
    expect(guided.resets).toBe(0);
    expect(guided.wall).toBeLessThan(plain.wall * 0.25);
    expect(guided.time).toBeLessThan(plain.time);
  });

  it("warns early, and asks for no braking when the car is slow", async () => {
    const sim = await RaceSim.create(map);
    const { track } = sim;
    const [corner] = tightCorners(track);
    if (!corner) throw new Error("No corner");
    const state = sim.state();
    const ask = (metres: number, kmh: number) => {
      const p = track.at(corner.from - metres);
      const position = track.locate(p.x, p.z);
      const v = kmh / 3.6;
      const car = { ...state.car, velocity: { x: p.tx * v, y: 0, z: p.tz * v } };
      return new CornerGuide(track).step(car, position);
    };
    expect(ask(300, 180)).toBeUndefined();
    expect(ask(110, 180)).toMatchObject({ action: "ready", turn: -1 });
    expect(ask(60, 180)?.action).toBe("brake");
    expect(ask(20, 60)?.action).toBe("ready");
    expect(ask(4, 60)?.action).toBe("steer");
    expect(ask(4, 88)?.action).toBe("drift");
  });
});
