import {
  dailySeed,
  legalMoves,
  levelDef,
  levelSeed,
  recordLevel,
  startLevel,
} from "@web-games/merge-trails-core";
import { describe, expect, it } from "vitest";
import { openSession } from "../src/game/open";
import { endRun, play, type Session, startSession, stateOfSession } from "../src/model/session";
import { attemptOn, clearRun, dailyStatus, saveSession } from "../src/save/persist";
import { defaultProfile, type Profile, parseProfile } from "../src/save/profile";

const TODAY = "2026-12-13";

const playSome = (session: Session, count: number): Session => {
  let current = session;
  for (let i = 0; i < count; i += 1) {
    const move = legalMoves(stateOfSession(current))[0];
    const step = move === undefined ? null : play(current, move);
    if (!step) break;
    current = step.session;
  }
  return current;
};

/** Finds the reference solution of a level and plays it. */
const winLevel = (id: number): Session => {
  let session = startSession({ mode: "level", level: id }, levelSeed(id));
  for (const char of levelDef(id).solution) {
    const step = play(session, "ABCD".indexOf(char));
    if (!step) throw new Error("solution does not replay");
    session = step.session;
  }
  return session;
};

describe("profile", () => {
  it("round trips through JSON and drops a bad run without losing progress", () => {
    const won = saveSession(defaultProfile(), winLevel(1));
    expect(won.progress.levels[0]?.stars).toBe(3);
    expect(parseProfile(JSON.parse(JSON.stringify(won)))).toEqual(won);
    const broken = { ...won, run: { nonsense: true }, daily: 5 };
    const parsed = parseProfile(JSON.parse(JSON.stringify(broken))) as Profile;
    expect(parsed.run).toBeNull();
    expect(parsed.daily).toBeNull();
    expect(parsed.progress.levels[0]?.stars).toBe(3);
    expect(parseProfile({ progress: { version: 2, levels: [] } })).toBeNull();
    expect(parseProfile("text")).toBeNull();
  });

  it("keeps a level in the run slot until it is won, then records the stars", () => {
    const profile = saveSession(
      defaultProfile(),
      playSome(startSession({ mode: "level", level: 3 }, levelSeed(3)), 3),
    );
    expect(profile.run?.options).toEqual({ mode: "level", level: 3 });
    expect(profile.progress.levels[2]?.stars).toBe(0);
    const won = saveSession(profile, winLevel(3));
    expect(won.run).toBeNull();
    expect(won.progress.levels[2]?.stars).toBe(3);
    expect(recordLevel(profile.progress, stateOfSession(winLevel(3))).levels[2]?.stars).toBe(3);
    expect(startLevel).toBeTypeOf("function");
  });

  it("records a finished endless run once and clears the slot", () => {
    const running = saveSession(
      defaultProfile(),
      playSome(startSession({ mode: "endless", size: 4 }, 8), 8),
    );
    expect(running.run).not.toBeNull();
    expect(running.progress.endless.games).toBe(0);
    const done = saveSession(
      running,
      endRun(playSome(startSession({ mode: "endless", size: 4 }, 8), 8)),
    );
    expect(done.run).toBeNull();
    expect(done.progress.endless.games).toBe(1);
    expect(done.progress.endless.bestScore).toBeGreaterThan(0);
    expect(clearRun(done)).toBe(done);
  });
});

describe("daily rule: one attempt per UTC day", () => {
  const dailySession = (): Session => startSession({ mode: "daily" }, dailySeed(TODAY), TODAY);

  it("is seeded by the core's dailySeed", () => {
    const opened = openSession(
      { kind: "daily" },
      { profile: defaultProfile(), today: TODAY, newSeed: () => 1 },
    );
    expect(opened?.fresh).toBe(true);
    expect(opened?.session.seed).toBe(dailySeed(TODAY));
    expect(opened?.session.date).toBe(TODAY);
    const other = openSession(
      { kind: "daily" },
      { profile: defaultProfile(), today: "2026-12-14", newSeed: () => 1 },
    );
    expect(other?.session.seed).not.toBe(dailySeed(TODAY));
  });

  it("is available, then playing, then done for the rest of the day", () => {
    let profile = defaultProfile();
    expect(dailyStatus(profile, TODAY)).toBe("available");
    profile = saveSession(profile, playSome(dailySession(), 4));
    expect(dailyStatus(profile, TODAY)).toBe("playing");
    expect(attemptOn(profile, TODAY)?.moves).toBe(4);
    const resumed = openSession({ kind: "daily" }, { profile, today: TODAY, newSeed: () => 1 });
    expect(resumed?.fresh).toBe(false);
    expect(resumed?.session.history.moves.length).toBe(4);
    profile = saveSession(profile, endRun(playSome(dailySession(), 4)));
    expect(dailyStatus(profile, TODAY)).toBe("done");
    expect(profile.progress.daily.lastDate).toBe(TODAY);
    expect(profile.progress.daily.played).toBe(1);
    expect(openSession({ kind: "daily" }, { profile, today: TODAY, newSeed: () => 1 })).toBeNull();
  });

  it("opens again the next UTC day and counts the streak", () => {
    let profile = saveSession(defaultProfile(), endRun(playSome(dailySession(), 5)));
    expect(dailyStatus(profile, "2026-12-14")).toBe("available");
    const next = startSession({ mode: "daily" }, dailySeed("2026-12-14"), "2026-12-14");
    profile = saveSession(profile, endRun(playSome(next, 5)));
    expect(profile.progress.daily.streak).toBe(2);
    expect(dailyStatus(profile, "2026-12-14")).toBe("done");
  });

  it("treats a day played on another device (synced save) as done", () => {
    const synced = saveSession(defaultProfile(), endRun(playSome(dailySession(), 3)));
    const fresh = { ...defaultProfile(), progress: synced.progress };
    expect(dailyStatus(fresh, TODAY)).toBe("done");
  });
});
