import { describe, expect, it } from "vitest";
import type { Coord } from "../board";
import { type CellPickModel, pickableCells, pickCell } from "../selection";

interface Move {
  from: Coord | null;
  to: Coord;
}
const at = (x: number, y: number): Coord => ({ x, y });
const model: CellPickModel<Move> = { origin: (m) => m.from, target: (m) => m.to };
const moves: Move[] = [
  { from: at(0, 0), to: at(0, 1) },
  { from: at(0, 0), to: at(1, 0) },
  { from: at(2, 2), to: at(2, 1) },
];

describe("tap to action", () => {
  it("lists sources, then the selected piece's targets", () => {
    expect(pickableCells(moves, model, null)).toEqual([at(0, 0), at(2, 2)]);
    expect(pickableCells(moves, model, at(0, 0))).toEqual([at(0, 1), at(1, 0)]);
    expect(pickableCells(moves, model, at(5, 5))).toEqual([]);
  });

  it("selects a source, then plays a target", () => {
    const first = pickCell(moves, model, null, at(0, 0));
    expect(first).toEqual({ selected: at(0, 0), action: null });
    const second = pickCell(moves, model, first.selected, at(1, 0));
    expect(second).toEqual({ selected: null, action: moves[1] });
  });

  it("switches source, deselects on a second tap and clears on a miss", () => {
    expect(pickCell(moves, model, at(0, 0), at(2, 2)).selected).toEqual(at(2, 2));
    expect(pickCell(moves, model, at(0, 0), at(0, 0))).toEqual({ selected: null, action: null });
    expect(pickCell(moves, model, at(0, 0), at(3, 3))).toEqual({ selected: null, action: null });
    expect(pickCell(moves, model, null, at(3, 3))).toEqual({ selected: null, action: null });
  });

  it("plays placement actions on the first tap", () => {
    const place: CellPickModel<Coord> = { target: (c) => c };
    const cells = [at(1, 1), at(2, 2)];
    expect(pickableCells(cells, place, null)).toEqual(cells);
    expect(pickCell(cells, place, null, at(2, 2))).toEqual({ selected: null, action: at(2, 2) });
    expect(pickCell(cells, place, null, at(0, 0))).toEqual({ selected: null, action: null });
    expect(pickCell(cells, place, at(1, 1), at(2, 2))).toEqual({ selected: null, action: null });
  });
});
