import { describe, expect, it } from "vitest";
import { CRACK_TICKS, TILE } from "./constants";
import { act, BROKEN, fresh, indexOf, place, placeOn, WHOLE, withTiles } from "./helpers.testkit";
import { core } from "./index";
import { CHUNK, regions, rollout, room, tileBeyond } from "./rollout";

const view = (state: ReturnType<typeof fresh>) => core.view(state, "p1");

describe("63 cracking ice: bot rollout", () => {
  it("cracks the tiles it crosses, stays alive on fresh ice, and sees a rival that never moves fall", () => {
    const state = withTiles(placeOn(placeOn(fresh(), "p1", 0, 4), "p2", 5, 0), {});
    const run = rollout(view(state), { x: 1, y: 0 }, 60);
    expect(run.meFellAt).toBeNull();
    expect(run.rivalFellAt).not.toBeNull();
    expect(run.me.x).toBeGreaterThan(40);
    expect(run.tiles[indexOf(1, 4)]).not.toBe(WHOLE);
    expect(run.risk).toBeGreaterThan(0);
  });

  it("sees its own fall when it stands on a tile that breaks", () => {
    const state = withTiles(placeOn(placeOn(fresh(), "p1", 2, 4), "p2", 5, 0), {
      [indexOf(2, 4)]: CRACK_TICKS,
    });
    const still = rollout(view(state), { x: 0, y: 0 }, 60);
    expect(still.meFellAt).toBeGreaterThanOrEqual(CRACK_TICKS - CHUNK);
    expect(still.meFellAt).toBeLessThanOrEqual(CRACK_TICKS + CHUNK);
    const into = rollout(view(withTiles(state, { [indexOf(3, 4)]: BROKEN })), { x: 1, y: 0 }, 60);
    expect(into.meFellAt).not.toBeNull();
  });

  it("sees the rival fall when it coasts onto a broken tile", () => {
    const moving = act(placeOn(placeOn(fresh(), "p1", 0, 8), "p2", 2, 2), "p2", {
      type: "steer",
      x: 1,
      y: 0,
    });
    const going = {
      ...moving,
      skaters: { ...moving.skaters, p2: { ...moving.skaters.p2, vx: -55 } },
    };
    const state = withTiles(going, { [indexOf(1, 2)]: BROKEN });
    const run = rollout(core.view(state, "p1"), { x: 0, y: 0 }, 90);
    expect(run.rivalFellAt).not.toBeNull();
  });

  it("starts from the velocity it already has", () => {
    const state = placeOn(placeOn(fresh(), "p1", 3, 4), "p2", 0, 0);
    const fast = { ...state, skaters: { ...state.skaters, p1: { ...state.skaters.p1, vx: 55 } } };
    const run = rollout(view(fast), { x: -1, y: 0 }, 6);
    expect(run.me.x).toBeGreaterThan(56);
  });

  it("counts reachable tiles and open ice", () => {
    const state = withTiles(placeOn(placeOn(fresh(), "p1", 2, 4), "p2", 3, 4), {
      [indexOf(0, 4)]: BROKEN,
    });
    const run = rollout(view(state), { x: 0, y: 0 }, 3);
    expect(regions(run).mine).toBeGreaterThan(40);
    expect(regions(run).theirs).toBeGreaterThan(40);
    expect(room(run)).toBeGreaterThan(10);
    const corner = rollout(
      view(placeOn(placeOn(fresh(), "p1", 0, 0), "p2", 5, 8)),
      { x: 0, y: 0 },
      3,
    );
    expect(room(corner)).toBeLessThan(room(run) + 1);
  });

  it("reads the tile a shove would send the rival onto", () => {
    const state = withTiles(place(place(fresh(), "p1", 44, 72), "p2", 52, 72), {
      [indexOf(4, 4)]: 5,
    });
    expect(tileBeyond(view(state), { x: 1, y: 0 })).toBe(5);
    expect(tileBeyond(view(state), { x: -1, y: 0 })).toBe(WHOLE);
    const edge = place(place(fresh(), "p1", 44, 72), "p2", 92, 72);
    expect(tileBeyond(view(edge), { x: 1, y: 0 })).toBe(WHOLE);
    expect(TILE).toBe(16);
  });
});
