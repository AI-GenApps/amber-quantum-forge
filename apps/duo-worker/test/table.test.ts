import { expect, test } from "bun:test";
import { move, poker } from "@repo/duo-protocol/table";
import { core as chase } from "@web-games/two-player-core/games/1-card-chase";
import { validRound } from "../src/saved-round";
import { advance, project, type Round, start } from "../src/table";

function act(t: Round, action: unknown, seat = t.turn!, seq = t.seq) {
  const accepted = advance(
    t,
    seat,
    move.parse({ type: "move", generation: 1, revision: 1, action, seq }),
  );
  expect(validRound(t, t.seats, t.turn === null)).toBeTrue();
  return accepted;
}
for (const gen of [1, 2]) {
  test(`only each player sees their secret and the final reveal ${gen}`, () => {
    for (const game of ["animal-quiz", "mystery-faces"] as const) {
      const t = start(game, [1, 4], gen),
        first = t.turn!,
        other = first === 1 ? 4 : 1;
      expect(act(t, { kind: "pick", face: 0 }, other)).toBeFalse();
      expect(act(t, { kind: "pick", face: 0 })).toBeTrue();
      expect(project(t, other).view).toMatchObject({ secret: null, reveal: null });
      expect(act(t, { kind: "pick", face: 1 })).toBeTrue();
      expect(project(t, first).view).toMatchObject({ secret: 0, reveal: null });
      expect(project(t, other).view).toMatchObject({ secret: 1, reveal: null });
      expect(act(t, { kind: "guess", face: 1 })).toBeTrue();
      expect(t.winner).toBe(first);
      expect(project(t, other).view).toHaveProperty(
        "reveal",
        gen === 1 ? { p1: 0, p2: 1 } : { p1: 1, p2: 0 },
      );
    }
  });
  test(`no partial ship or hidden symbol crosses seats ${gen}`, () => {
    const t = start("fleet-hunt", [1, 5], gen);
    for (const row of [0, 4])
      expect(
        act(t, {
          kind: "fleet",
          ships: [4, 3, 3, 2].map((length, i) => ({
            length,
            row: row + i,
            col: 0,
            horizontal: true,
          })),
        }),
      ).toBeTrue();
    const first = t.turn!;
    expect(act(t, { kind: "fire", cell: 32 })).toBeTrue();
    expect(project(t, first).view).toMatchObject({
      sunk: [],
      shots: [{ cell: 32, result: "hit" }],
    });
    const p = start("pair-flip", [1, 2], gen);
    expect(act(p, { flip: 2 })).toBeTrue();
    for (const seat of p.seats) {
      const v = project(p, seat).view;
      if (!("history" in v)) throw Error("Missing cards");
      expect(v.cards.filter((c) => c.state === "down")).toEqual(Array(19).fill({ state: "down" }));
      expect(v.history.map((c) => c.pos)).toEqual([2]);
    }
  });
  test(`a full chase never exposes a draw pile ${gen}`, () => {
    const t = start("card-chase", [1, 3], gen);
    while (t.turn && t.seq < 500) {
      const a = chase.legalActions?.(
        t.state as ReturnType<typeof chase.init>,
        t.turn === 1 ? "p1" : "p2",
      )[0];
      expect(act(t, a)).toBeTrue();
      for (const seat of t.seats) expect(project(t, seat).view).not.toHaveProperty("deck");
    }
    expect(t.turn).toBeNull();
  });
}
for (const count of [2, 3, 4, 5])
  test(`server deals and settles ${count} seats`, () => {
    const t = start(
      "poker",
      Array.from({ length: count }, (_, i) => i + 1),
      1,
    );
    expect(() => project(t, 6)).toThrow();
    expect(act(t, 21)).toBeFalse();
    expect(act(t, "fold", (t.turn! % count) + 1)).toBeFalse();
    const folded = t.turn;
    expect(act(t, "fold")).toBeTrue();
    if (t.turn) expect(act(t, "call", t.turn, 0)).toBeFalse();
    while (t.turn && t.seq < 40) {
      for (const seat of t.seats) {
        const v = poker.parse(project(t, seat).view);
        for (const p of v.players) expect(p.cards.length).toBe(seat === p.seat ? 2 : 0);
      }
      expect(act(t, "call")).toBeTrue();
    }
    expect(t.turn).toBeNull();
    for (const seat of t.seats) {
      const v = poker.parse(project(t, seat).view);
      expect(v.players.reduce((n, p) => n + p.chips, 0)).toBe(1000 * count);
      for (const p of v.players)
        expect(p.cards.length).toBe(p.seat === seat || (count > 2 && p.seat !== folded) ? 2 : 0);
    }
  });
test("two all-ins run out the board without another turn", () => {
  const t = start("poker", [1, 2], 1);
  expect(act(t, 1000)).toBeTrue();
  expect(act(t, "call")).toBeTrue();
  const v = poker.parse(project(t, 1).view);
  expect(v.board).toHaveLength(5);
  expect(v.players.reduce((n, p) => n + p.chips, 0)).toBe(2000);
  expect(t.turn).toBeNull();
});
