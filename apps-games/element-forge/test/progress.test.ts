import { core } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import {
  commitMove,
  currentStreak,
  dailyOf,
  dailyState,
  endClassic,
  giveUp,
  startClassic,
  startDaily,
  utcToday,
} from "../src/state/progress";
import {
  newSession,
  restoreSession,
  type Session,
  savedRunOf,
  sessionOver,
  tryMove,
} from "../src/state/session";
import { emptyAppSave, parseAppSave } from "../src/state/types";

const DAY = "2026-12-13";

const playToEnd = (save: ReturnType<typeof emptyAppSave>, session: Session) => {
  let current = session;
  let next = save;
  while (!sessionOver(current)) {
    const move = core.legalMoves(current.run.state)[0] as number;
    const outcome = tryMove(current, move);
    if (!outcome) break;
    current = outcome.session;
    next = commitMove(next, current, outcome.events);
  }
  return { save: next, session: current };
};

describe("daily board", () => {
  it("is seeded by core.dailySeed and stores the attempt", () => {
    const save = startDaily(emptyAppSave(), DAY);
    expect(save.daily?.date).toBe(DAY);
    expect(save.daily?.run.seed).toBe(core.dailySeed(DAY));
    expect(save.daily?.status).toBe("playing");
    expect(dailyState(save, DAY)).toBe("playing");
    expect(dailyState(save, "2026-12-14")).toBe("new");
  });

  it("allows one attempt per day: starting again changes nothing", () => {
    const first = startDaily(emptyAppSave(), DAY);
    expect(startDaily(first, DAY)).toBe(first);
    const session = restoreSession(
      "daily",
      DAY,
      first.daily?.run ?? { seed: 0, moves: "", undosLeft: 0 },
    );
    const finished = playToEnd(first, session);
    expect(finished.save.daily?.status).toBe("finished");
    expect(dailyState(finished.save, DAY)).toBe("done");
    expect(startDaily(finished.save, DAY)).toBe(finished.save);
    expect(dailyOf(finished.save, DAY)?.score).toBe(finished.session.run.state.score);
    expect(finished.save.stats.dailiesPlayed).toBe(1);
    expect(finished.save.stats.dailyBest).toBe(finished.session.run.state.score);
  });

  it("is the same board for every player on a date and a new one the next day", () => {
    expect(startDaily(emptyAppSave(), DAY).daily?.run.seed).toBe(
      startDaily(emptyAppSave(), DAY).daily?.run.seed,
    );
    expect(core.dailySeed(DAY)).not.toBe(core.dailySeed("2026-12-14"));
  });

  it("uses a day up when the player gives up", () => {
    const started = startDaily(emptyAppSave(), DAY);
    const session = restoreSession("daily", DAY, started.daily?.run as never);
    const moved = tryMove(session, core.legalMoves(session.run.state)[0] as number);
    const save = giveUp(
      commitMove(started, moved?.session as Session, moved?.events ?? []),
      moved?.session as Session,
    );
    expect(save.daily?.status).toBe("gave-up");
    expect(startDaily(save, DAY)).toBe(save);
    expect(save.streak.count).toBe(1);
  });

  it("counts a streak across consecutive days and breaks it after a gap", () => {
    let save = emptyAppSave();
    for (const date of ["2026-12-10", "2026-12-11", "2026-12-12"]) {
      save = startDaily(save, date);
      const session = restoreSession("daily", date, save.daily?.run as never);
      save = giveUp(save, session);
    }
    expect(save.streak).toEqual({ last: "2026-12-12", count: 3, best: 3 });
    expect(currentStreak(save.streak, "2026-12-13")).toBe(3);
    expect(currentStreak(save.streak, "2026-12-14")).toBe(0);
    save = startDaily(save, "2026-12-15");
    save = giveUp(save, restoreSession("daily", "2026-12-15", save.daily?.run as never));
    expect(save.streak).toEqual({ last: "2026-12-15", count: 1, best: 3 });
  });

  it("formats today as a UTC date", () => {
    expect(utcToday(new Date("2026-12-13T23:59:59Z"))).toBe("2026-12-13");
    expect(utcToday(new Date("2026-12-14T00:00:00Z"))).toBe("2026-12-14");
  });
});

describe("classic game and profile", () => {
  it("stores the run, then records the game when it ends", () => {
    const started = startClassic(emptyAppSave(), 31);
    expect(started.classic?.seed).toBe(31);
    const session = restoreSession("classic", null, started.classic as never);
    const done = playToEnd(started, session);
    expect(done.save.classic).toBeNull();
    expect(done.save.profile.games).toBe(1);
    expect(done.save.profile.best).toBe(done.session.run.state.score);
    expect(done.save.profile.book & done.session.run.state.discovered).toBe(
      done.session.run.state.discovered,
    );
    expect(done.save.stats.moves).toBe(done.session.run.moves.length);
  });

  it("counts an abandoned game when a new one starts", () => {
    const first = startClassic(emptyAppSave(), 1);
    const session = restoreSession("classic", null, first.classic as never);
    const moved = tryMove(session, core.legalMoves(session.run.state)[0] as number) as NonNullable<
      ReturnType<typeof tryMove>
    >;
    const mid = commitMove(first, moved.session, moved.events);
    expect(mid.classic?.moves.length).toBe(1);
    const second = startClassic(mid, 2);
    expect(second.profile.games).toBe(1);
    expect(second.classic?.seed).toBe(2);
    expect(second.classic?.moves).toBe("");
    expect(endClassic(emptyAppSave()).profile.games).toBe(0);
  });

  it("writes the book as soon as an element is found", () => {
    const started = startClassic(emptyAppSave(), 12);
    const session = restoreSession("classic", null, started.classic as never);
    const moved = tryMove(session, core.legalMoves(session.run.state)[0] as number) as NonNullable<
      ReturnType<typeof tryMove>
    >;
    const save = commitMove(started, moved.session, moved.events);
    expect(save.profile.book & 1).toBe(1);
  });
});

describe("stored app save", () => {
  it("round-trips through JSON", () => {
    const save = startClassic(startDaily(emptyAppSave(), DAY), 77);
    expect(parseAppSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it("repairs damaged parts and rejects a damaged profile", () => {
    const save = startClassic(emptyAppSave(), 77);
    const damaged = { ...save, classic: { seed: "x" }, daily: 5, stats: null, streak: "no" };
    const parsed = parseAppSave(damaged);
    expect(parsed?.classic).toBeNull();
    expect(parsed?.daily).toBeNull();
    expect(parsed?.stats.moves).toBe(0);
    expect(parseAppSave({ ...save, profile: { version: 2, best: -1 } })).toBeNull();
    expect(parseAppSave("nope")).toBeNull();
    expect(savedRunOf(newSession("classic", 4)).moves).toBe("");
  });
});
