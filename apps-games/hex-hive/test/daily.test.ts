import { core } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { makeEnv, NOON } from "./helpers/env";
import { live, playOut } from "./helpers/play";

const DAY = 86_400_000;

describe("daily board", () => {
  it("is seeded by the core's dailySeed for the UTC date", async () => {
    const test = makeEnv();
    await test.env.boot();
    expect(test.env.session.startDaily()).toBe("started");
    const state = live(test.env.session);
    expect(state.mode).toBe("daily");
    expect(state.date).toBe("2026-12-13");
    expect(state.seed).toBe(core.dailySeed("2026-12-13"));
    expect(state.history.present.cells).toEqual([
      ...core.newGame(core.dailySeed("2026-12-13")).cells,
    ]);
  });

  it("gives everyone the same board on the same date and a different one the next day", async () => {
    const a = makeEnv();
    const b = makeEnv();
    await a.env.boot();
    await b.env.boot();
    a.env.session.startDaily();
    b.env.session.startDaily();
    expect(a.env.session.state.get()?.history.present.cells).toEqual(
      b.env.session.state.get()?.history.present.cells,
    );
    const c = makeEnv();
    c.clock.now = NOON + DAY;
    await c.env.boot();
    c.env.session.startDaily();
    expect(c.env.session.state.get()?.seed).not.toBe(a.env.session.state.get()?.seed);
  });

  it("allows one attempt per day: continue while playing, then no replay once finished", async () => {
    const test = makeEnv();
    await test.env.boot();
    const { session, profile } = test.env;
    expect(profile.dailyStatus("2026-12-13")).toBe("available");
    session.startDaily();
    session.swipe(core.legalMoves(live(session).history.present)[0] as 0);
    expect(profile.dailyStatus("2026-12-13")).toBe("in-progress");
    expect(session.startDaily()).toBe("resumed");
    expect(session.state.get()?.history.present.moves).toBe(1);
    playOut(session);
    const outcome = session.state.get()?.outcome;
    expect(outcome?.mode).toBe("daily");
    expect(outcome?.streak).toBe(1);
    expect(profile.dailyStatus("2026-12-13")).toBe("done");
    expect(profile.get().save.daily?.score).toBe(outcome?.score);
    expect(session.startDaily()).toBe("done");
  });

  it("counts a daily abandoned for a new game as the attempt, ending it with the score so far", async () => {
    const test = makeEnv();
    await test.env.boot();
    const { session, profile } = test.env;
    session.startDaily();
    for (let i = 0; i < 5; i += 1) {
      session.swipe(core.legalMoves(live(session).history.present)[0] as 0);
    }
    const score = live(session).history.present.score;
    session.startClassic();
    expect(profile.dailyStatus("2026-12-13")).toBe("done");
    expect(profile.get().save.daily?.score).toBe(score);
    expect(session.startDaily()).toBe("done");
  });

  it("marks the attempt used when its saved game is gone", async () => {
    const test = makeEnv();
    await test.env.boot();
    test.env.session.startDaily();
    test.env.profile.setResume(null, 3);
    expect(test.env.profile.dailyStatus("2026-12-13")).toBe("used");
    expect(test.env.session.startDaily()).toBe("used");
  });

  it("survives a reload: still one attempt", async () => {
    const first = makeEnv();
    await first.env.boot();
    first.env.session.startDaily();
    playOut(first.env.session);
    await first.env.profile.flush();
    const second = makeEnv({ adapter: first.adapter });
    await second.env.boot();
    expect(second.env.session.startDaily()).toBe("done");
  });

  it("opens a new attempt the next UTC day and extends the streak", async () => {
    const first = makeEnv();
    await first.env.boot();
    first.env.session.startDaily();
    playOut(first.env.session);
    await first.env.profile.flush();
    const next = makeEnv({ adapter: first.adapter });
    next.clock.now = NOON + DAY;
    await next.env.boot();
    expect(next.env.profile.dailyStatus("2026-12-14")).toBe("available");
    expect(next.env.session.startDaily()).toBe("started");
    playOut(next.env.session);
    expect(next.env.profile.get().save.streak.count).toBe(2);
  });

  it("settles a daily left unfinished on an earlier day when the app opens", async () => {
    const first = makeEnv();
    await first.env.boot();
    first.env.session.startDaily();
    for (let i = 0; i < 4; i += 1) {
      first.env.session.swipe(core.legalMoves(live(first.env.session).history.present)[0] as 0);
    }
    await first.env.profile.flush();
    const later = makeEnv({ adapter: first.adapter });
    later.clock.now = NOON + 2 * DAY;
    await later.env.boot();
    const { save } = later.env.profile.get();
    expect(save.resume).toBeNull();
    expect(save.daily?.date).toBe("2026-12-13");
    expect(save.gamesPlayed).toBe(1);
  });
});
