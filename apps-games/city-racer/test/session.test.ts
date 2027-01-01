// @vitest-environment node
import { NO_INPUT, type PlayerInput } from "@city-drive/app/src/input/types";
import { createAutopilot, RACER, RaceSim } from "@city-racer/core";
import { describe, expect, it } from "vitest";
import { createQuality, startsLow, TIERS } from "../src/game/quality";
import { Session, type SessionOptions } from "../src/game/session";
import { defaults, load, STORAGE_KEY, type Store, save } from "../src/game/storage";
import { fixture } from "./fixtures";

function memory(initial?: string): Store & { value: string | undefined } {
  const store = {
    value: initial,
    getItem: () => store.value ?? null,
    setItem: (_key: string, value: string) => {
      store.value = value;
    },
  };
  return store;
}

/** These drive a time trial; the races have their own tests below. */
const trialStore = () => memory('{"mode":"trial"}');

async function session(options: Partial<SessionOptions> = {}) {
  const sim = await RaceSim.create(fixture);
  let held: PlayerInput = NO_INPUT;
  const s = new Session({
    sim,
    input: () => held,
    store: trialStore(),
    touch: false,
    intro: false,
    onChange: () => {},
    ...options,
  });
  const run = (steps: number) => {
    for (let i = 0; i < steps; i++) s.step();
  };
  const hold = (input: Partial<PlayerInput>) => {
    held = { ...NO_INPUT, ...input };
  };
  return { s, sim, run, hold };
}

describe("storage", () => {
  it.each([
    undefined,
    "not json",
    "null",
    '{"best":{"a":{"time":"x"}},"quality":"ultra"}',
  ])("falls back to defaults for %s", (raw) => {
    expect(load(memory(raw))).toEqual(defaults());
  });

  it("survives blocked storage", () => {
    const blocked: Store = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(load(blocked)).toEqual(defaults());
    expect(() => save(blocked, defaults())).not.toThrow();
    expect(load(undefined)).toEqual(defaults());
  });

  it("keeps what was saved, under the game's key", () => {
    let key = "";
    const store = memory();
    const saved = {
      best: { loop: { time: 60, splits: [30, 60] } },
      races: { loop: { hard: { place: 2, time: 192.4 } } },
      mode: "trial",
      difficulty: "hard",
      route: "seaport-dash",
      quality: "low",
      autoGas: false,
      cornerSigns: false,
      autoBrake: true,
      sound: false,
    };
    const spy = (k: string, v: string) => {
      key = k;
      store.setItem(k, v);
    };
    save({ ...store, setItem: spy }, saved as never);
    expect(key).toBe(STORAGE_KEY);
    expect(load(store)).toEqual(saved);
  });
});

describe("quality", () => {
  it("starts low on phones and small machines", () => {
    expect(startsLow({ coarsePointer: true, memory: 16, cores: 16 })).toBe(true);
    expect(startsLow({ coarsePointer: false, memory: 4, cores: 16 })).toBe(true);
    expect(startsLow({ coarsePointer: false, memory: undefined, cores: 4 })).toBe(true);
    expect(startsLow({ coarsePointer: false, memory: 8, cores: 8 })).toBe(false);
  });

  it("steps down on slow frames, and stays put once chosen", () => {
    const device = { coarsePointer: false, memory: 8, cores: 8 };
    const auto = createQuality("auto", device);
    for (let i = 0; i < 100; i++) auto.record(50);
    expect(auto.tier).not.toBe(TIERS[0]);
    const high = createQuality("high", device);
    for (let i = 0; i < 100; i++) high.record(50);
    expect(high.tier).toBe(TIERS[0]);
  });
});

describe("session", () => {
  it("moves nothing until Drive, then counts down", async () => {
    const { s, run, hold } = await session();
    hold({ throttle: 1 });
    run(60);
    expect(s.hud().countdown).toBe(3);
    s.drive();
    run(10);
    expect(s.hud()).toMatchObject({ countdown: 3, street: "South Street" });
    run(180);
    expect(s.screen).toBe("race");
    expect(s.hud()).toMatchObject({ countdown: 0, go: true, street: undefined });
  });

  it("plays the opening shot once, and any press skips it", async () => {
    const { s, run } = await session({ intro: true });
    s.drive();
    expect(s.screen).toBe("intro");
    s.skipIntro();
    expect(s.screen).toBe("race");
    run(1);
  });

  it("holds the clock while paused and counts back in", async () => {
    const { s, sim, run, hold } = await session();
    s.drive();
    hold({ throttle: 1 });
    run(300);
    s.togglePause();
    const time = sim.state().lap.time;
    run(120);
    expect(sim.state().lap.time).toBe(time);
    s.open("settings");
    s.back();
    expect(s.screen).toBe("pause");
    s.back();
    expect(s.hud().countdown).toBe(3);
    run(179);
    expect(sim.state().lap.time).toBe(time);
    run(2);
    expect(sim.state().lap.time).toBeGreaterThan(time);
    s.pause();
    s.restart();
    expect(s.hud()).toMatchObject({ countdown: 3, time: 0, lap: 1 });
  });

  it("drives itself forward on touch unless the brake is held", async () => {
    const { s, run, hold } = await session({ touch: true });
    s.drive();
    run(300);
    expect(s.hud().kmh).toBeGreaterThan(40);
    hold({ throttle: -1 });
    run(30);
    expect(s.braking).toBe(true);
  });

  it("saves the best lap with its splits and shows the split against it", async () => {
    const store = trialStore();
    const sim = await RaceSim.create(fixture);
    const pilot = createAutopilot(sim.track, RACER);
    const s = new Session({
      sim,
      input: () => ({ ...pilot(sim.state().car), reset: false }),
      store,
      touch: false,
      intro: false,
      onChange: () => {},
    });
    s.drive();
    let banner = false;
    let split: number | undefined;
    for (let i = 0; i < 60 * 90 && sim.state().lap.lap < 3; i++) {
      s.step();
      banner ||= s.hud().banner?.best === true;
      if (sim.state().lap.lap === 2) split ??= s.hud().split;
    }
    expect(banner).toBe(true);
    expect(split).toBeDefined();
    expect(load(store).best.fixture?.splits).toHaveLength(4);
  });
});

describe("a covered screen", () => {
  it("holds the opening shot and the countdown until it is uncovered", async () => {
    let covered = true;
    const { s, sim, run, hold } = await session({ intro: true, covered: () => covered });
    hold({ throttle: 1 });
    s.drive();
    run(600);
    expect(s.screen).toBe("intro");
    expect(s.introTime).toBe(0);
    expect(sim.state().lap.countdown).toBe(3);
    covered = false;
    run(600);
    expect(s.screen).toBe("race");
    expect(sim.state().car.speedKmh).toBeGreaterThan(20);
  });
});

describe("a race in the session", () => {
  const racing = async (options: Partial<SessionOptions> = {}) => {
    let seed = 0;
    const out = await session({ store: memory(), seed: () => ++seed, ...options });
    return out;
  };

  it("lines up the grid from the title and follows the chosen mode and level", async () => {
    const store = memory();
    const { s, sim } = await racing({ store });
    expect(sim.setup).toMatchObject({ mode: "race", difficulty: "easy", laps: 3 });
    expect(s.hud().race).toMatchObject({ place: 4, of: 4, lap: 1 });
    expect(s.traffic).toHaveLength(6);
    s.choose({ difficulty: "hard" });
    expect(s.traffic).toHaveLength(10);
    s.choose({ mode: "trial" });
    expect(s.hud().race).toBeUndefined();
    expect([s.rivals, s.traffic]).toEqual([[], []]);
    expect(load(store)).toMatchObject({ mode: "trial", difficulty: "hard" });
  });

  it("restarts the same race from pause, and can leave for the title", async () => {
    const { s, sim, run } = await racing();
    s.drive();
    run(600);
    const { seed } = sim.setup;
    s.pause();
    s.restart();
    expect(sim.setup.seed).toBe(seed);
    expect(s.hud()).toMatchObject({ countdown: 3, race: { time: 0 } });
    s.pause();
    s.quit();
    expect(s.screen).toBe("title");
    expect(sim.setup.seed).not.toBe(seed);
  });

  it("runs three laps to the results, saves the best and starts anew on a rematch", async () => {
    const store = memory();
    const sim = await RaceSim.create(fixture);
    let pilot: ReturnType<RaceSim["script"]> | undefined;
    let seed = 0;
    const s = new Session({
      sim,
      input: () => {
        pilot ??= sim.script("expert");
        return { ...pilot(), reset: false };
      },
      store,
      touch: false,
      intro: false,
      onChange: () => {},
      onRestart: () => {
        pilot = undefined;
      },
      seed: () => ++seed,
    });
    s.drive();
    const messages = new Set<string>();
    for (let i = 0; i < 60 * 300 && s.screen !== "results"; i++) {
      s.step();
      const message = s.hud().race?.message;
      if (message) messages.add(message);
    }
    expect(s.screen).toBe("results");
    expect(messages).toContain("Final lap");
    expect([...messages].some((m) => m.endsWith("place"))).toBe(true);
    const result = s.results();
    expect(result?.rows).toHaveLength(4);
    expect(result?.bestLap).toBeGreaterThan(0);
    expect(load(store).races.fixture?.easy).toEqual({ place: result?.place, time: result?.time });
    // The trial's record is left alone.
    expect(load(store).best).toEqual({});
    const before = sim.setup.seed;
    s.rematch("medium");
    expect(s.screen).toBe("race");
    expect(sim.setup).toMatchObject({ difficulty: "medium" });
    expect(sim.setup.seed).not.toBe(before);
    expect(s.results()).toBeUndefined();
    expect(s.hud()).toMatchObject({ countdown: 3, race: { time: 0, lap: 1 } });
  });

  it("reads a save from before races existed and keeps its laps", () => {
    const old = '{"best":{"a":{"time":61,"splits":[61]}},"quality":"high","autoGas":false}';
    expect(load(memory(old))).toMatchObject({
      best: { a: { time: 61 } },
      quality: "high",
      autoGas: false,
      mode: "race",
      difficulty: "easy",
      races: {},
    });
  });
});

describe("sharp corners", () => {
  async function approach(saved: string) {
    const store = memory(saved);
    const t = await session({ store });
    t.s.drive();
    t.run(200);
    t.hold({ throttle: 1 });
    const seen: { action: string; braking: boolean }[] = [];
    for (let i = 0; i < 1200 && seen.at(-1)?.action !== "drift"; i++) {
      const pilot = createAutopilot(t.sim.track, RACER)(t.sim.state().car);
      t.hold({ throttle: 1, steer: pilot.steer });
      // The step acts on what the one before it said.
      const before = t.s.hud().corner?.action;
      t.run(1);
      if (before) seen.push({ action: before, braking: t.s.braking });
    }
    return seen;
  }

  it("says what to do, and leaves the brakes to the driver", async () => {
    const seen = await approach('{"mode":"trial"}');
    expect(seen.some((s) => s.action === "brake")).toBe(true);
    expect(seen.some((s) => s.braking)).toBe(false);
  });

  it("brakes by itself when asked to in Settings", async () => {
    const seen = await approach('{"mode":"trial","autoBrake":true}');
    const asked = seen.filter((s) => s.action === "brake");
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((s) => s.braking)).toBe(true);
  });

  it("says nothing with the signs off", async () => {
    expect(await approach('{"mode":"trial","cornerSigns":false}')).toEqual([]);
  });
});
