/// Daily memory-challenge behaviour that every store must provide; run against the memory
/// store (`training-service.test.ts`) and PostgreSQL (`training-postgres.test.ts`).
import {
  dailyPosition,
  GENERATOR_VERSION,
  parsePlacement,
  squaresPlacement,
} from "@web-games/chess-core";
import { expect, it } from "vitest";
import type { ChessTrainingResultWire } from "./contracts";
import type { harness } from "./test-helpers";
import type { DailySubmission } from "./training";
import { utcDate } from "./training";

type Harness = ReturnType<typeof harness>;

const DAY_MS = 86_400_000;
const EMPTY = "8/8/8/8/8/8/8/8";

/** A day far from any other test run, so a database that keeps its rows still starts empty. */
const freshDay = (): number =>
  Date.UTC(2100, 0, 1, 12) + Math.floor(Math.random() * 800 * 365) * DAY_MS;

/** The piece placement field of the day's target position. */
const targetPlacement = (date: string): string => dailyPosition(date).fen.split(" ")[0] ?? "";

/** The day's target with its first `drop` pieces removed (the server scores it below 100). */
const withoutPieces = (date: string, drop: number): { placement: string; accuracy: number } => {
  const target = targetPlacement(date);
  const squares = Array.from(parsePlacement(target) ?? []);
  const total = squares.filter((piece) => piece !== 0).length;
  let removed = 0;
  for (let i = 0; i < 64 && removed < drop; i++) {
    if (squares[i] !== 0) {
      squares[i] = 0;
      removed++;
    }
  }
  return {
    placement: squaresPlacement(squares),
    accuracy: Math.round(((total - drop) / total) * 100),
  };
};

export function trainingScenarios(make: () => Harness, tag: () => string): void {
  const player = (base: string) => `${base}-${tag()}`;

  /** A harness whose clock sits on a fresh day, and that day's date. */
  function day() {
    const h = make();
    h.clock.now = freshDay();
    const date = utcDate(h.clock.now);
    const submit = (uid: string, over: Partial<DailySubmission> = {}) =>
      h.service.submitDailyTraining(uid, "other", {
        date,
        placement: targetPlacement(date),
        durationMs: 20_000,
        generatorVersion: GENERATOR_VERSION,
        ...over,
      });
    return { h, date, submit };
  }

  it("scores the placement on the server and ignores any accuracy the client sends", async () => {
    const { h, date, submit } = day();
    const perfect = await submit(player("p"));
    expect(perfect).toMatchObject({ date, accuracy: 100, rank: 1 });
    const part = withoutPieces(date, 2);
    expect(part.accuracy).toBeLessThan(100);
    const lower = await submit(player("q"), { placement: part.placement, accuracy: 100 } as never);
    expect(lower.accuracy).toBe(part.accuracy);
    expect((await submit(player("z"), { placement: EMPTY })).accuracy).toBe(0);
    const board = await h.service.dailyTrainingLeaderboard(null, date, 10);
    expect(board.entries.map((e) => e.accuracy)).toEqual([100, part.accuracy, 0]);
    expect(board.generatorVersion).toBe(GENERATOR_VERSION);
  });

  it("rejects a wrong generator version, bad dates and bad placements without storing anything", async () => {
    const { h, date, submit } = day();
    const uid = player("v");
    await expect(submit(uid, { generatorVersion: GENERATOR_VERSION + 1 })).rejects.toMatchObject({
      status: 409,
      code: "generator_mismatch",
    });
    const now = h.clock.now;
    for (const offset of [-2, 2, -30]) {
      await expect(submit(uid, { date: utcDate(now + offset * DAY_MS) })).rejects.toMatchObject({
        status: 400,
        code: "chess_invalid_request",
      });
    }
    for (const placement of [
      "",
      "nonsense",
      "8/8/8/8/8/8/8",
      "9/8/8/8/8/8/8/8",
      `${EMPTY} w - - 0 1`,
      "8/8/8/8/8/8/8/8/8",
      "8/".repeat(40),
    ]) {
      await expect(submit(uid, { placement })).rejects.toMatchObject({
        status: 400,
        code: "chess_invalid_request",
      });
    }
    expect((await h.service.dailyTrainingLeaderboard(uid, date, 10)).entries).toEqual([]);
    // Not stored, so a correct attempt afterwards is still the first one.
    expect((await submit(uid)).accuracy).toBe(100);
  });

  it("accepts yesterday and tomorrow by the server's UTC day", async () => {
    const { h, submit } = day();
    const now = h.clock.now;
    for (const offset of [-1, 1]) {
      const date = utcDate(now + offset * DAY_MS);
      const result = await submit(player("w"), {
        date,
        placement: targetPlacement(date),
      });
      expect(result).toMatchObject({ date, accuracy: 100 });
    }
  });

  it("clamps the duration to 1 second .. 30 minutes", async () => {
    const { h, date, submit } = day();
    const quick = await submit(player("c1"), { durationMs: 12 });
    const slow = await submit(player("c2"), { durationMs: 99 * 60_000 });
    expect(quick.durationMs).toBe(1_000);
    expect(slow.durationMs).toBe(30 * 60_000);
    const board = await h.service.dailyTrainingLeaderboard(null, date, 10);
    expect(board.entries.map((e) => e.durationMs)).toEqual([1_000, 1_800_000]);
  });

  it("keeps the first submission and answers repeats with the stored result", async () => {
    const { h, date, submit } = day();
    const uid = player("f");
    const part = withoutPieces(date, 3);
    const first = await submit(uid, { placement: part.placement, durationMs: 30_000 });
    h.clock.now += 5_000;
    const repeats = await Promise.allSettled([submit(uid), submit(uid, { placement: EMPTY })]);
    for (const repeat of repeats) {
      expect(repeat).toMatchObject({
        status: "rejected",
        reason: { status: 409, code: "already_submitted", extra: { result: first } },
      });
    }
    const board = await h.service.dailyTrainingLeaderboard(uid, date, 10);
    expect(board.entries).toHaveLength(1);
    expect(board.you).toEqual(first);
  });

  it("lets exactly one of two simultaneous first submissions through", async () => {
    const { submit } = day();
    const uid = player("r");
    const results = await Promise.allSettled([submit(uid), submit(uid)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason).toMatchObject({ status: 409, code: "already_submitted" });
  });

  it("ranks by accuracy, then duration, then submission time, with usernames and own rank", async () => {
    const { h, date, submit } = day();
    const [a, b, c, d, e] = ["a", "b", "c", "d", "e"].map(player);
    const names = new Map<string, string>();
    for (const uid of [a, b, c, d, e]) {
      const nickname = `L${tag()}${names.size}`.slice(0, 20);
      names.set(uid, (await h.service.setNickname(uid, { nickname }, "google")).nickname);
    }
    const lower = withoutPieces(date, 1).placement;
    await submit(a, { durationMs: 20_000 });
    h.clock.now += 1_000;
    await submit(b, { durationMs: 10_000 });
    h.clock.now += 1_000;
    await submit(c, { durationMs: 10_000 });
    h.clock.now += 1_000;
    await submit(d, { placement: lower, durationMs: 2_000 });
    h.clock.now += 1_000;
    await submit(e, { placement: EMPTY, durationMs: 1_000 });

    const board = await h.service.dailyTrainingLeaderboard(c, date, 50);
    expect(board.entries.map((row) => row.nickname)).toEqual(
      [b, c, a, d, e].map((uid) => names.get(uid)),
    );
    expect(board.entries.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(board.entries.map((row) => row.you)).toEqual([false, true, false, false, false]);
    expect(JSON.stringify(board)).not.toContain(c);
    expect(board.you).toMatchObject({ rank: 2, accuracy: 100, durationMs: 10_000 });

    // Own rank survives a short list.
    const short = await h.service.dailyTrainingLeaderboard(d, date, 2);
    expect(short.entries.map((row) => row.rank)).toEqual([1, 2]);
    expect(short.you).toMatchObject({ rank: 4, durationMs: 2_000 });
    // A caller without a result, and an anonymous one, see no `you`.
    for (const viewer of [player("nobody"), null]) {
      const view = await h.service.dailyTrainingLeaderboard(viewer, date, 50);
      expect(view.you).toBeNull();
      expect(view.entries.some((row) => row.you)).toBe(false);
    }
    // Other days stay separate.
    const other = utcDate(h.clock.now + 400 * DAY_MS);
    expect((await h.service.dailyTrainingLeaderboard(null, other, 50)).entries).toEqual([]);
  });

  it("deletes a player's training rows with the account", async () => {
    const { h, date, submit } = day();
    const [leaver, stayer] = [player("lv"), player("st")];
    const name = (await h.service.setNickname(leaver, { nickname: `Gone${tag()}` }, "google"))
      .nickname;
    await submit(leaver, { durationMs: 5_000 });
    await submit(stayer, { durationMs: 9_000 });
    await h.service.deleteAccount(leaver);
    await h.service.deleteAccount(leaver);
    const board = await h.service.dailyTrainingLeaderboard(stayer, date, 50);
    expect(board.entries).toHaveLength(1);
    expect(board.entries[0]).toMatchObject({ rank: 1, you: true });
    expect(JSON.stringify(board)).not.toContain(name);
    const remaining = await h.store.transact(async (tx) => ({
      gone: await tx.getTrainingDaily(leaver, date),
      kept: await tx.getTrainingDaily(stayer, date),
    }));
    expect(remaining.gone).toBeNull();
    expect(remaining.kept).not.toBeNull();
    // A player who never trained is deleted without error.
    await h.service.deleteAccount(player("never"));
  });

  it("returns the stored result shape", async () => {
    const { submit } = day();
    const result: ChessTrainingResultWire = await submit(player("s"));
    expect(Object.keys(result).sort()).toEqual([
      "accuracy",
      "createdAt",
      "date",
      "durationMs",
      "rank",
    ]);
    expect(new Date(result.createdAt).toISOString()).toBe(result.createdAt);
  });
}
