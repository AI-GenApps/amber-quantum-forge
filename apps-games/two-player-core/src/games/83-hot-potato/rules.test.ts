import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { context, fresh, holding, makeRng, meterAt, toss, wait } from "./helpers.testkit";
import {
  BASE_PERIOD_TICKS,
  BASE_ZONE,
  core,
  FLIGHT_TICKS,
  FUMBLE_LOCK_TICKS,
  FUSE_MAX_TICKS,
  FUSE_MIN_TICKS,
  heatOf,
  inZoneAfter,
  MIN_PERIOD_TICKS,
  MIN_ZONE,
  markerPos,
  meta as metadata,
  meterView,
  newMeter,
  periodFor,
  ROUND_END_TICKS,
  type ThrowAction,
  zoneWidthFor,
} from "./index";

const good = meterAt(21); // marker in the middle of the bar, inside the zone
const bad = meterAt(0); // marker on the left edge, outside the zone

describe("83 hot potato: setup and metadata", () => {
  it("names the game and keeps the default match of first to 3 rounds", () => {
    expect(core.id).toBe("83-hot-potato");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ roundEndTicks: ROUND_END_TICKS });
    expect(ROUND_END_TICKS).toBe(78);
    expect(metadata).toMatchObject({ id: 83, slug: "hot-potato", arch: "RT", hasBot: true });
    expect(metadata.minTouchPoints).toBe(2);
  });

  it("gives the potato to the seat that goes first, with a 1.4 s meter and a 26% zone", () => {
    for (const first of ["p1", "p2"] as const) {
      const state = fresh(3, first);
      expect(state.holder).toBe(first);
      expect(state.flight).toBeNull();
      expect(state.meter.period).toBe(84);
      expect(state.meter.zoneWidth).toBeCloseTo(0.26, 9);
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
    }
  });

  it("draws a fuse of 7 to 13 seconds and a zone that fits on the bar, from the seed", () => {
    const fuses = new Set<number>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const state = fresh(seed);
      expect(state.fuse).toBeGreaterThanOrEqual(FUSE_MIN_TICKS);
      expect(state.fuse).toBeLessThanOrEqual(FUSE_MAX_TICKS);
      expect(state.meter.zoneStart).toBeGreaterThanOrEqual(0);
      expect(state.meter.zoneStart + state.meter.zoneWidth).toBeLessThanOrEqual(1);
      fuses.add(state.fuse);
    }
    expect(fuses.size).toBeGreaterThan(50);
    expect(fresh(7)).toEqual(fresh(7));
    expect(fresh(7)).not.toEqual(fresh(8));
  });
});

describe("83 hot potato: the throw meter", () => {
  it("sweeps left to right in half a period and back", () => {
    expect(markerPos(84, 0)).toBe(0);
    expect(markerPos(84, 21)).toBe(0.5);
    expect(markerPos(84, 42)).toBe(1);
    expect(markerPos(84, 63)).toBe(0.5);
    expect(markerPos(84, 84)).toBe(0);
    expect(markerPos(84, -21)).toBe(0.5);
  });

  it("advances one phase a step and wraps", () => {
    const state = holding("p1", meterAt(83));
    expect(wait(state, 1).meter.phase).toBe(0);
    expect(wait(state, 2).meter.phase).toBe(1);
  });

  it("gets faster by 0.1 s and tighter by 2 points per pass, down to 0.7 s and 14%", () => {
    expect(periodFor(0)).toBe(BASE_PERIOD_TICKS);
    expect(periodFor(1)).toBe(78);
    expect(periodFor(3)).toBe(66);
    expect(periodFor(7)).toBe(MIN_PERIOD_TICKS);
    expect(periodFor(40)).toBe(MIN_PERIOD_TICKS);
    expect(zoneWidthFor(0)).toBeCloseTo(BASE_ZONE, 9);
    expect(zoneWidthFor(1)).toBeCloseTo(0.24, 9);
    expect(zoneWidthFor(6)).toBeCloseTo(MIN_ZONE, 9);
    expect(zoneWidthFor(40)).toBe(MIN_ZONE);
  });

  it("seeds a new meter: the same rng gives the same one, and the zone moves", () => {
    expect(newMeter(2, makeRng(5))).toEqual(newMeter(2, makeRng(5)));
    const starts = new Set(Array.from({ length: 30 }, (_, i) => newMeter(1, makeRng(i)).zoneStart));
    expect(starts.size).toBeGreaterThan(20);
  });

  it("is in the zone from its start to its end, edges included", () => {
    const meter = meterAt(0);
    expect(inZoneAfter(meter, 0)).toBe(false);
    expect(inZoneAfter(meter, 21)).toBe(true);
    expect(inZoneAfter(meterAt(0, { zoneStart: 0, zoneWidth: 0.2 }), 0)).toBe(true);
    expect(inZoneAfter(meterAt(42), 0)).toBe(false);
    expect(meterView(meterAt(21)).inZone).toBe(true);
    expect(meterView(meterAt(10)).dir).toBe(1);
    expect(meterView(meterAt(60)).dir).toBe(-1);
  });
});

describe("83 hot potato: throwing", () => {
  it("sends the potato flying when the marker is in the zone", () => {
    const state = toss(holding("p1", good), "p1");
    expect(state.holder).toBeNull();
    expect(state.flight).toEqual({ to: "p2", left: FLIGHT_TICKS });
    expect(state.passes).toBe(1);
    expect(state.throws).toEqual({ p1: 1, p2: 0 });
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
  });

  it("fumbles when the marker is outside the zone: 0.5 s lockout and the potato stays", () => {
    let state = toss(holding("p1", bad), "p1");
    expect(state.holder).toBe("p1");
    expect(state.flight).toBeNull();
    expect(state.passes).toBe(0);
    expect(state.locks.p1).toBe(FUMBLE_LOCK_TICKS);
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(false);
    state = wait(state, FUMBLE_LOCK_TICKS - 1);
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(false);
    state = wait(state, 1);
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(true);
    expect(state.holder).toBe("p1");
  });

  it("flies for 0.5 s, then the rival holds it with a new, faster meter", () => {
    let state = toss(holding("p1", good), "p1");
    state = wait(state, FLIGHT_TICKS - 1);
    expect(state.holder).toBeNull();
    expect(core.view(state, "p2").meter).toBeNull();
    expect(core.isLegal(state, "p2", { type: "throw" })).toBe(false);
    state = wait(state, 1);
    expect(state.holder).toBe("p2");
    expect(state.flight).toBeNull();
    expect(state.meter.period).toBe(78);
    expect(state.meter.zoneWidth).toBeCloseTo(0.24, 9);
    expect(core.view(state, "p1").meter).not.toBeNull();
  });

  it("lets the potato go back and forth, each pass shrinking the meter", () => {
    let state = holding("p1", good);
    for (let pass = 1; pass <= 4; pass += 1) {
      const seat = pass % 2 === 1 ? "p1" : "p2";
      state = toss(
        { ...state, meter: { ...state.meter, phase: state.meter.period / 4 }, fuse: 5000 },
        seat,
      );
      // the zone is random, so move it under the marker
      state = state.holder === null ? wait(state, FLIGHT_TICKS) : state;
      state = {
        ...state,
        meter: { ...state.meter, zoneStart: 0.3, phase: state.meter.period / 4 },
      };
    }
    expect(state.passes).toBe(4);
    expect(state.throws.p1).toBe(2);
    expect(state.throws.p2).toBe(2);
    expect(state.meter.period).toBe(60);
  });

  it("takes only the holder's throw", () => {
    const state = holding("p1", good);
    expect(core.isLegal(state, "p2", { type: "throw" })).toBe(false);
    expect(() => toss(state, "p2")).toThrow(/83-hot-potato: p2 cannot throw/);
  });

  it("refuses a throw from a locked seat, in flight, after the blast and for bad input", () => {
    const state = holding("p1", good);
    const legal = (s: typeof state, seat: "p1" | "p2", action: unknown): boolean =>
      core.isLegal(s, seat, action as ThrowAction);
    expect(legal(state, "p1", { type: "throw" })).toBe(true);
    expect(legal({ ...state, locks: { p1: 3, p2: 0 } }, "p1", { type: "throw" })).toBe(false);
    expect(legal(toss(state, "p1"), "p1", { type: "throw" })).toBe(false);
    expect(legal({ ...state, loser: "p1" }, "p1", { type: "throw" })).toBe(false);
    expect(legal(state, "p1", { type: "tap" })).toBe(false);
    expect(legal(state, "p1", null)).toBe(false);
    expect(legal(state, "p3" as "p1", { type: "throw" })).toBe(false);
  });

  it("does not change the state it was given", () => {
    const state = holding("p1", good);
    const before = JSON.stringify(state);
    toss(state, "p1");
    wait(state, 20);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("lists a throw only for a seat that may throw", () => {
    const state = holding("p1", good);
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "throw" }]);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });
});

describe("83 hot potato: the fuse", () => {
  it("ends the round when the fuse runs out: the holder loses, the rival scores", () => {
    let state = holding("p1", bad, { fuse: 3 });
    state = wait(state, 2);
    expect(core.outcome(state)).toBeNull();
    state = wait(state, 1);
    expect(state.loser).toBe("p1");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(false);
    expect(wait(state, 5)).toEqual(state);
    expect(core.view(state, "p1").exploded).toBe(true);
  });

  it("blows where it lands: a potato in flight when the fuse ends loses for the seat it flies to", () => {
    let state = toss(holding("p1", good, { fuse: 40 }), "p1");
    state = wait(state, 10);
    expect(state.loser).toBeNull();
    state = wait(state, 30);
    expect(state.loser).toBe("p2");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("blows on the landing step when both happen together", () => {
    let state = toss(holding("p1", good, { fuse: FLIGHT_TICKS }), "p1");
    state = wait(state, FLIGHT_TICKS);
    expect(state.loser).toBe("p2");
  });

  it("shows the heat in three levels and never the fuse itself", () => {
    expect(heatOf(5000)).toBe("warm");
    expect(heatOf(181)).toBe("warm");
    expect(heatOf(180)).toBe("hot");
    expect(heatOf(73)).toBe("hot");
    expect(heatOf(72)).toBe("flaming");
    expect(heatOf(1)).toBe("flaming");
    for (const fuse of [500, 150, 30]) {
      const view = core.view(holding("p1", good, { fuse }), "p2");
      expect(JSON.stringify(view)).not.toContain(`"fuse"`);
      expect(Object.values(view)).not.toContain(fuse);
    }
    expect(core.view(holding("p1", good, { fuse: 150 }), "p1").heat).toBe("hot");
  });

  it("shows the meter to both seats while someone holds the potato", () => {
    const state = holding("p1", meterAt(60));
    for (const seat of ["p1", "p2"] as const) {
      const view = core.view(state, seat);
      expect(view.you).toBe(seat);
      expect(view.holder).toBe("p1");
      expect(view.meter).toMatchObject({ dir: -1, period: 84, phase: 60, zoneStart: 0.4 });
      expect(view.meter?.pos).toBeCloseTo(0.5714, 3);
    }
  });
});

describe("83 hot potato: a match through the runner", () => {
  it("is first to 3 rounds, alternating who holds the potato first", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "throw" })).toBe(false); // countdown
    const firstHolders: (string | null)[] = [];
    let round = 0;
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      runner.tick();
      const { match, game } = runner.state();
      if (match.phase === "playing" && match.round !== round) {
        round = match.round;
        firstHolders.push(game?.holder ?? null);
      }
    }
    const { match } = runner.state();
    // nobody throws, so the first holder loses every round: p1, p2, p1, p2, p1
    expect(firstHolders).toEqual(["p1", "p2", "p1", "p2", "p1"]);
    expect(match.phase).toBe("match-end");
    expect(match.scores).toEqual({ p1: 2, p2: 3 });
    expect(match.winner).toBe("p2");
  });

  it("gives the same log for the same seed and inputs", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 9, mode: "friend", makeRng });
      runner.begin();
      for (let i = 0; i < 3000; i += 1) {
        runner.tick();
        const game = runner.state().game;
        if (game?.holder && core.view(game, game.holder).meter?.inZone) {
          runner.submit(game.holder, { type: "throw" });
        }
      }
      return runner.log();
    };
    const a = play();
    expect(a.length).toBeGreaterThan(3);
    expect(play()).toEqual(a);
  });

  it("needs no rng to apply a throw", () => {
    expect(toss(holding("p2", good), "p2").flight?.to).toBe("p1");
    expect(context.rng).toBeDefined();
  });
});
