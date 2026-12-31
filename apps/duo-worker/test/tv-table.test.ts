import { expect, test } from "bun:test";
import { type Audience, publicBoard } from "@repo/duo-protocol/tv";
import type { ChaseState } from "@web-games/two-player-core/games/1-card-chase";
import type { PairFlipState } from "@web-games/two-player-core/games/35-pair-flip";
import { cores, project } from "../src/table";
import { frame, screen } from "../src/tv-view";
import { fixture, now } from "./saved-fixture";

const games = [
  "backgammon",
  "pair-flip",
  "wall-dash",
  "dot-bloom",
  "card-chase",
  "shut-the-box",
  "dice-sheet-2",
] as const;
function check(v: Audience, state: unknown) {
  const game = cores[v.game];
  if (game.score) expect(v.scores).toEqual(game.score(state));
  switch (v.game) {
    case "pair-flip": {
      const s = state as PairFlipState;
      expect(v.cards).toEqual(
        s.claimed.map((owner, i) =>
          owner
            ? { state: "claimed", owner, symbol: s.layout[i]! }
            : s.first === i || s.mismatch?.includes(i)
              ? { state: "up", symbol: s.layout[i]! }
              : { state: "down" },
        ),
      );
      expect(v.recent.every((i) => v.cards[i]?.state !== "down")).toBeTrue();
      break;
    }
    case "card-chase": {
      const s = state as ChaseState;
      expect(v.shown).toEqual(s.shown);
      expect(v.played).toEqual(s.deck.discard.slice(-3));
      expect(v.deckLeft).toBe(s.deck.draw.length);
      expect(s.pawns).toEqual(v.pawns);
      break;
    }
    case "wall-dash":
      expect(state).toMatchObject({
        pawns: v.pawns,
        walls: v.walls,
        wallsLeft: v.wallsLeft,
        last: v.last,
      });
      break;
    case "backgammon":
      expect(state).toMatchObject({
        points: v.points,
        bar: v.bar,
        off: v.scores,
        roll: v.roll,
        remaining: v.remaining,
      });
      break;
    case "dot-bloom":
      expect(state).toMatchObject({ owner: v.owner, dots: v.dots, last: v.last });
      break;
    case "shut-the-box":
      expect(state).toMatchObject({ dice: v.dice, open: v.open, stuck: v.stuck });
      break;
    case "dice-sheet-2":
      expect(game.view(state, "p1")).toMatchObject({
        sheets: v.sheets,
        held: v.held,
        dice: v.dice,
        rollsLeft: v.rollsLeft,
      });
      break;
  }
}
for (const game of games)
  test(game + " exposes only the current public position through the result", () => {
    const { s, db, cmd, begin } = fixture(game);
    const matchId = begin();
    const t = s.table!;
    const core = cores[game];
    for (let seq = 0; seq < 900; seq++) {
      const wire = JSON.stringify(frame(s, db, now));
      expect(wire).not.toMatch(
        /"(layout|history|seed|deck|hand|draws|rng|order|future|preview|you|secret|id)":/,
      );
      const data = JSON.parse(wire);
      const v = publicBoard.parse(data.board ?? data.last?.board);
      if (!("game" in v) || v.game !== game) throw Error("Wrong game");
      expect(v.seq).toBe(seq);
      check(v, t.state);
      expect(publicBoard.safeParse({ ...v, seed: 42 }).success).toBeFalse();
      if (!t.turn) {
        expect(data.last.remaining).toBe(20000);
        expect(frame(s, db, now + 20000).last?.board).toBeUndefined();
        return;
      }
      const seat = t.turn === t.seats[0] ? "p1" : "p2";
      const actions = core.legalActions!(t.state, seat);
      let action = actions[0];
      if (game === "dice-sheet-2") action = actions.at(-1);
      if (game === "pair-flip") {
        const p = t.state as PairFlipState;
        const hidden = p.layout.filter(
          (_, i) => v.game === "pair-flip" && v.cards[i]?.state === "down",
        );
        const layout = p.layout.map((n, i) =>
          v.game === "pair-flip" && v.cards[i]?.state === "down" ? hidden.pop()! : n,
        );
        expect(screen({ ...t, game, state: { ...p, layout } })).toEqual(v);
        if (p.first !== null)
          action = {
            flip: p.layout.findIndex(
              (n, i) =>
                i !== p.first && (seq === 1 ? n !== p.layout[p.first!] : n === p.layout[p.first!]),
            ),
          };
      }
      if (game === "card-chase") {
        const p = t.state as ChaseState;
        expect(
          screen({
            ...t,
            game,
            state: { ...p, deck: { ...p.deck, draw: [...p.deck.draw].reverse() } },
          }),
        ).toEqual(v);
      }
      expect(cmd(seat === "p1" ? 0 : 1, "move", { action, seq, matchId })).toBeTrue();
    }
    throw Error("No result");
  });

test("only accepted moves change the highlight and only the audience sees it", () => {
  const { s, begin, cmd } = fixture("dice-sheet-2");
  const matchId = begin();
  const t = s.table!;
  const move = (action: unknown) => cmd(0, "move", { matchId, seq: t.seq, action });
  expect(move({ type: "roll" })).toBeTrue();
  expect(move({ type: "hold", die: 2 })).toBeTrue();
  expect(screen(t)).toMatchObject({ changed: 2 });
  expect(cmd(1, "move", { matchId, seq: t.seq, action: { type: "hold", die: 1 } })).toBeFalse();
  expect(screen(t)).toMatchObject({ changed: 2 });
  for (const seat of t.seats)
    expect(project(t, seat)).toEqual(project({ ...t, highlight: { changed: 1 } }, seat));
  expect(move({ type: "roll" })).toBeTrue();
  expect(screen(t)).toMatchObject({ changed: null, scored: null });
  expect(move({ type: "score", row: 0 })).toBeTrue();
  expect(screen(t)).toMatchObject({ changed: null, scored: { seat: "p1", row: 0 } });
  expect(cmd(1, "move", { matchId, seq: t.seq, action: { type: "roll" } })).toBeTrue();
  expect(screen(t)).toMatchObject({ changed: null, scored: null });
});
