import { dailySeed } from "@web-games/drop-fuse-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { dropInto } from "../src/game/run";
import { dailyStatus, liveStreak } from "../src/state/daily";
import { createServices } from "../src/state/services";
import { DAY_MS, NOW, TODAY } from "./helpers/env";
import { columns } from "./helpers/play";

const boot = async (adapter = createMemoryAdapter(), clock = { value: NOW }) => {
  const services = createServices({
    adapter,
    now: () => clock.value,
    randomSeed: () => 4242,
  });
  await services.start();
  return { services, adapter, clock };
};

describe("save and resume", () => {
  it("resumes a classic game exactly after a reload", async () => {
    const first = await boot();
    let run = first.services.runs.startClassic();
    for (const column of columns(5, 14)) {
      if (run.state.over) break;
      run = dropInto(run, column).run;
      first.services.runs.keep(run);
    }
    await first.services.profile.flush();

    const second = await boot(first.adapter);
    const again = second.services.runs.resume("classic");
    expect(again).not.toBeNull();
    expect(again?.seed).toBe(run.seed);
    expect(again?.moves).toEqual(run.moves);
    expect(again?.state).toEqual(run.state);
    expect(again?.session).toEqual(run.session);
  });

  it("starts empty on a new device and keeps undo counts across a reload", async () => {
    const first = await boot();
    expect(first.services.runs.resume("classic")).toBeNull();
    let run = first.services.runs.startClassic();
    run = dropInto(run, 0).run;
    run = { ...run, session: { undosLeft: 1, undoneAt: 1 } };
    first.services.runs.keep(run);
    await first.services.profile.flush();
    const second = await boot(first.adapter);
    expect(second.services.runs.resume("classic")?.session).toEqual({ undosLeft: 1, undoneAt: 1 });
  });

  it("finishing a game records the statistics and drops the game in progress", async () => {
    const { services } = await boot();
    let run = services.runs.startClassic();
    for (const column of [0, 1, 2, 3, 4, 0, 1, 2]) run = dropInto(run, column).run;
    const summary = services.runs.finish(run);
    expect(summary.moves).toHaveLength(8);
    const { save } = services.profile.get();
    expect(save.gamesPlayed).toBe(1);
    expect(save.bestScore).toBe(run.state.score);
    expect(save.current).toBeNull();
    expect(services.runs.resume("classic")).toBeNull();
  });

  it("an empty game does not count as played", async () => {
    const { services } = await boot();
    const run = services.runs.startClassic();
    services.runs.finish(run);
    expect(services.profile.get().save.gamesPlayed).toBe(0);
  });

  it("starting a new game counts the unfinished one", async () => {
    const { services } = await boot();
    let run = services.runs.startClassic();
    run = dropInto(run, 2).run;
    services.runs.keep(run);
    services.runs.startClassic();
    expect(services.profile.get().save.gamesPlayed).toBe(1);
  });

  it("survives a corrupt save by starting fresh", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set("drop-fuse.save", "{not json");
    await adapter.set(
      "drop-fuse.app",
      JSON.stringify({ v: 1, data: { onboarded: "yes", streak: 5 } }),
    );
    const { services } = await boot(adapter);
    expect(services.profile.get().save.gamesPlayed).toBe(0);
    expect(services.profile.get().app.onboarded).toBe(false);
  });

  it("reset progress wipes the save but keeps onboarding done", async () => {
    const { services } = await boot();
    let run = services.runs.startClassic();
    run = dropInto(run, 0).run;
    services.runs.finish(run);
    await services.resetProgress();
    expect(services.profile.get().save.gamesPlayed).toBe(0);
    expect(services.profile.get().app.onboarded).toBe(true);
  });
});

describe("daily board", () => {
  it("is seeded by the core daily seed of the UTC date", async () => {
    const { services } = await boot();
    const run = services.runs.startDaily();
    expect(run?.seed).toBe(dailySeed(TODAY));
    expect(run?.date).toBe(TODAY);
  });

  it("gives everyone the same board and queue on the same day", async () => {
    const a = (await boot()).services.runs.startDaily();
    const b = (await boot()).services.runs.startDaily();
    expect(a?.state.queue).toEqual(b?.state.queue);
  });

  it("resumes the same attempt instead of starting a second one", async () => {
    const first = await boot();
    let run = first.services.runs.startDaily();
    run = dropInto(run as NonNullable<typeof run>, 3).run;
    first.services.runs.keep(run);
    await first.services.profile.flush();
    expect(dailyStatus(first.services.profile.get(), TODAY)).toEqual({ kind: "playing", moves: 1 });
    const second = await boot(first.adapter);
    const resumed = second.services.runs.startDaily();
    expect(resumed?.moves).toEqual([3]);
  });

  it("allows one attempt per day: after finishing, the board is closed until tomorrow", async () => {
    const { services, clock } = await boot();
    let run = services.runs.startDaily();
    run = dropInto(run as NonNullable<typeof run>, 0).run;
    services.runs.finish(run);
    expect(dailyStatus(services.profile.get(), TODAY).kind).toBe("done");
    expect(services.runs.startDaily()).toBeNull();
    expect(services.profile.get().save.daily).toEqual({
      date: TODAY,
      score: run.state.score,
      best: run.state.highest,
    });
    clock.value += DAY_MS;
    expect(dailyStatus(services.profile.get(), services.today()).kind).toBe("ready");
    expect(services.runs.startDaily()?.date).toBe("2026-12-14");
  });

  it("keeps the done state after a reload", async () => {
    const first = await boot();
    let run = first.services.runs.startDaily();
    run = dropInto(run as NonNullable<typeof run>, 0).run;
    first.services.runs.finish(run);
    await first.services.profile.flush();
    const second = await boot(first.adapter);
    expect(second.services.runs.startDaily()).toBeNull();
  });

  it("builds a streak over consecutive days and resets it after a gap", async () => {
    const { services, clock } = await boot();
    const playToday = (): void => {
      let run = services.runs.startDaily();
      run = dropInto(run as NonNullable<typeof run>, 1).run;
      services.runs.finish(run);
    };
    playToday();
    expect(services.profile.get().app.streak).toMatchObject({ count: 1, best: 1, last: TODAY });
    clock.value += DAY_MS;
    playToday();
    expect(services.profile.get().app.streak).toMatchObject({ count: 2, best: 2 });
    expect(liveStreak(services.profile.get(), services.today())).toBe(2);
    clock.value += 3 * DAY_MS;
    expect(liveStreak(services.profile.get(), services.today())).toBe(0);
    playToday();
    expect(services.profile.get().app.streak).toMatchObject({ count: 1, best: 2 });
  });

  it("settles a daily left over from an earlier day when the app opens", async () => {
    const first = await boot();
    let run = first.services.runs.startDaily();
    run = dropInto(run as NonNullable<typeof run>, 2).run;
    first.services.runs.keep(run);
    await first.services.profile.flush();
    const next = await boot(first.adapter, { value: NOW + DAY_MS });
    const { save, app } = next.services.profile.get();
    expect(app.dailyRun).toBeNull();
    expect(save.daily?.date).toBe(TODAY);
    expect(dailyStatus(next.services.profile.get(), "2026-12-14").kind).toBe("ready");
  });

  it("notifies listeners (the G4 leaderboard seam) with the encoded run", async () => {
    const { services } = await boot();
    const seen: Array<{ mode: string; moves: number }> = [];
    services.runs.subscribe((summary) =>
      seen.push({ mode: summary.mode, moves: summary.moves.length }),
    );
    let run = services.runs.startDaily();
    run = dropInto(run as NonNullable<typeof run>, 0).run;
    services.runs.finish(run);
    expect(seen).toEqual([{ mode: "daily", moves: 1 }]);
  });
});

describe("settings", () => {
  it("persists every switch across a reload", async () => {
    const first = await boot();
    await first.services.settings.set({
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
      colorBlind: true,
    });
    const second = await boot(first.adapter);
    expect(second.services.settings.get()).toMatchObject({
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
      colorBlind: true,
    });
  });

  it("toggles and resets", async () => {
    const { services } = await boot();
    await services.settings.toggle("colorBlind");
    expect(services.settings.get().colorBlind).toBe(true);
    await services.settings.reset();
    expect(services.settings.get().colorBlind).toBe(false);
    expect(services.settings.get().sound).toBe(true);
  });

  it("combines the player's choice with the system preference", async () => {
    const { services } = await boot();
    expect(services.settings.effectiveReducedMotion(false)).toBe(false);
    expect(services.settings.effectiveReducedMotion(true)).toBe(true);
    await services.settings.set({ reducedMotion: true });
    expect(services.settings.effectiveReducedMotion(false)).toBe(true);
  });

  it("ignores junk in storage and fills the defaults", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set(
      "drop-fuse.settings",
      JSON.stringify({ v: 1, data: { sound: "loud", colorBlind: 1 } }),
    );
    const { services } = await boot(adapter);
    expect(services.settings.get()).toMatchObject({ sound: true, colorBlind: false });
  });
});
