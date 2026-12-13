import { core, legalMoves, UNDO_LIMIT } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import type { FeedbackEvent } from "../src/feedback/events";
import { createSession } from "../src/game/session";
import { makeEnv } from "./helpers/env";
import { live, playOut } from "./helpers/play";

const started = async (seed = 4242) => {
  const test = makeEnv({ seeds: [seed] });
  await test.env.boot();
  return { test, env: test.env, session: test.env.session };
};

describe("classic session", () => {
  it("starts with three tiles and the seeded board of the core", async () => {
    const { session } = await started(77);
    session.startClassic();
    const state = session.state.get();
    expect(state?.mode).toBe("classic");
    expect(state?.tiles).toHaveLength(3);
    expect(state?.history.present.cells).toEqual([...core.newGame(77).cells]);
  });

  it("applies a legal swipe: one more move, one new tile, animation data for the board", async () => {
    const { session } = await started();
    session.startClassic();
    const before = live(session);
    const direction = legalMoves(before.history.present)[0] as 0;
    expect(session.swipe(direction)).toBe(true);
    const after = session.state.get();
    expect(after?.history.present.moves).toBe(1);
    expect(after?.seq).toBe((before?.seq ?? 0) + 1);
    expect(after?.tiles.filter((tile) => tile.fresh === "spawn")).toHaveLength(1);
  });

  it("refuses an illegal swipe without recording a move", async () => {
    const { session, env } = await started();
    session.startClassic();
    const blockedDirection = (): 0 | 1 | 2 | 3 | 4 | 5 | undefined =>
      ([0, 1, 2, 3, 4, 5] as const).find(
        (d) => !legalMoves(live(session).history.present).includes(d),
      );
    // Sliding packs the tiles against an edge; some direction soon has nothing left to do.
    for (let guard = 0; guard < 30 && blockedDirection() === undefined; guard += 1) {
      session.swipe(legalMoves(live(session).history.present)[0] as 0);
    }
    const blocked = blockedDirection();
    expect(blocked).toBeDefined();
    const moves = live(session).history.present.moves;
    const message = env.announcer.message.get();
    expect(session.swipe(blocked as 0)).toBe(false);
    expect(live(session).history.present.moves).toBe(moves);
    expect(env.announcer.message.get()).not.toBe(message);
    expect(env.announcer.message.get()).toContain("Nothing moves");
  });

  it("undoes the last move (restoring the generator) and runs out after the limit", async () => {
    const { session } = await started();
    session.startClassic();
    const first = live(session);
    const direction = legalMoves(first.history.present)[0] as 0;
    session.swipe(direction);
    const afterMove = live(session);
    expect(session.undo()).toBe(true);
    const undone = live(session);
    expect(undone.history.present.cells).toEqual(first.history.present.cells);
    expect(undone.history.undosLeft).toBe(UNDO_LIMIT - 1);
    // The same swipe brings the same tile again: no spawn fishing.
    session.swipe(direction);
    expect(session.state.get()?.history.present.cells).toEqual(afterMove.history.present.cells);
    for (let i = 0; i < UNDO_LIMIT; i += 1) {
      session.undo();
      const moves = legalMoves(live(session).history.present);
      session.swipe(moves[0] as 0);
    }
    expect(session.state.get()?.history.undosLeft).toBe(0);
    expect(session.undo()).toBe(false);
  });

  it("cannot undo before the first move", async () => {
    const { session } = await started();
    session.startClassic();
    expect(session.undo()).toBe(false);
  });

  it("emits merge feedback while playing and game-over feedback last", async () => {
    const test = makeEnv();
    const events: FeedbackEvent[] = [];
    const session = createSession({
      profile: test.env.profile,
      today: test.env.today,
      newSeed: () => 3,
      feedback: { emit: (event) => void events.push(event) },
      announce: () => undefined,
    });
    session.startClassic();
    playOut(session);
    expect(events).toContain("merge");
    expect(events).toContain("slide");
    expect(events).toContain("milestone");
    expect(events.at(-1)).toBe("gameover");
  });

  it("finishes: records the score and clears the saved game", async () => {
    const { session, env } = await started(9);
    session.startClassic();
    playOut(session);
    const state = live(session);
    expect(state.over).toBe(true);
    expect(state.outcome?.score).toBe(state.history.present.score);
    expect(state.outcome?.newBestScore).toBe(true);
    const { save, meta } = env.profile.get();
    expect(save.gamesPlayed).toBe(1);
    expect(save.bestScore).toBe(state.history.present.score);
    expect(save.resume).toBeNull();
    expect(meta.totalMoves).toBe(state.history.present.moves);
    expect(session.swipe(0)).toBe(false);
  });
});
