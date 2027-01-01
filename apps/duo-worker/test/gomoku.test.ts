import { expect, test } from "bun:test";
import { move, tableView } from "@repo/duo-protocol/table";
import type { GomokuState } from "@web-games/two-player-core/games/124-gomoku";
import { validRound } from "../src/saved-round";
import { advance, project, start } from "../src/table";

const command = (seq: number, action: unknown) =>
  move.parse({ type: "move", seq, action, generation: 1, revision: 1 });

test("two seats play five in a row on the server, and the opening alternates", () => {
  const t = start("gomoku", [1, 4], 1);
  expect(start("gomoku", [1, 4], 2).turn).toBe(4);
  const cells = [0, 15, 1, 16, 2, 17, 3, 18, 4];
  for (const cell of cells) expect(advance(t, t.turn!, command(t.seq, { cell }))).toBeTrue();
  expect(t.turn).toBeNull();
  expect(t.winner).toBe(1);
  expect(validRound(structuredClone(t), [1, 4], true)).toBeTrue();
  for (const seat of [1, 4])
    expect(tableView.parse(project(t, seat)).view).toMatchObject({
      winner: "p1",
      line: [0, 1, 2, 3, 4],
    });
});

test("refuses taken points, wrong turns, stale moves and damaged boards", () => {
  const t = start("gomoku", [1, 2], 1);
  expect(advance(t, 1, command(0, { cell: 112 }))).toBeTrue();
  const before = JSON.stringify(t);
  expect(advance(t, 1, command(1, { cell: 0 }))).toBeFalse();
  expect(advance(t, 2, command(1, { cell: 112 }))).toBeFalse();
  expect(advance(t, 2, command(0, { cell: 0 }))).toBeFalse();
  expect(() => command(1, { cell: 225 })).toThrow();
  expect(JSON.stringify(t)).toBe(before);
  expect(validRound(structuredClone(t), [1, 2], false)).toBeTrue();
  for (const damage of [
    (s: GomokuState) => s.cells.pop(),
    (s: GomokuState) => {
      s.cells[0] = 3;
    },
    (s: GomokuState) => {
      s.cells[0] = 1;
    },
    (s: GomokuState) => {
      s.moves = 2;
    },
  ]) {
    const copy = structuredClone(t);
    damage(copy.state as GomokuState);
    expect(validRound(copy, [1, 2], false)).toBeFalse();
  }
});

test("Dot Bloom still refuses a cell beyond its own board", () => {
  const t = start("dot-bloom", [1, 2], 1);
  expect(advance(t, 1, command(0, { cell: 25 }))).toBeFalse();
  expect(t.seq).toBe(0);
});
