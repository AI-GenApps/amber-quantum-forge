import { createRng } from "@web-games/kit/rng";
import { expect, test } from "vitest";
import { CLASSIC_SHEET, sheetScore } from "../games/10-dice-sheet";
import { pointOnSector } from "../games/23-dart-board";
import { totalOf } from "../games/79-ten-pin-bowling";
import { type Contest, newContest, playContest, recordPins } from "./index";

for (const size of [2, 3, 5]) {
  const seats = Array.from({ length: size }, (_, i) => i + 1);
  test(size + " bowl in frame order through perfect and mixed bonus games", () => {
    const c: Contest = newContest("ten-pin-bowling", seats, createRng(1));
    if (c.game !== "ten-pin-bowling") throw Error();
    const perfect = [[10], [10], [10], [10, 10, 10]],
      mixed = [[7, 3], [4, 2], [10], [10, 5, 4]];
    for (let i = 0; i < 4; i++)
      for (const seat of seats)
        for (const pins of (seat === 1 ? perfect : mixed)[i]!) {
          expect(c.turn).toBe(seat);
          recordPins(c, pins, []);
        }
    expect(c.rows.map((p) => totalOf(p.rolls))).toEqual(seats.map((n) => (n === 1 ? 120 : 64)));
    expect(c.winner).toBe(1);
    expect(c.turn).toBeNull();
  });
  test(size + " equal cards play three roll-offs before drawing", () => {
    const c: Contest = newContest("ten-pin-bowling", seats, createRng(1));
    if (c.game !== "ten-pin-bowling") throw Error();
    for (let i = 0; i < size * 11; i++) recordPins(c, 0, []);
    expect(c.attempt).toBe(3);
    expect(c.winner).toBeNull();
    expect(c.turn).toBeNull();
  });
  test(
    size + " players get equal turns, bust restores the entire turn and 301 finishes exactly",
    () => {
      const rng = createRng(2),
        c: Contest = newContest("dart-board", seats, rng);
      if (c.game !== "dart-board") throw Error();
      const dart = (slot: number, radius: number) => {
        c.phase = { x: 0, y: 0 };
        const { x, y } = pointOnSector(slot, radius);
        expect(
          playContest(
            c,
            { type: "dart", dx: x / 0.6, dy: y / 0.6, travel: 100, age: 0, held: 0 },
            rng,
          ),
        ).toBe(true);
      };
      for (let i = 0; i < 3; i++) dart(0, 23);
      for (let i = 0; i < (size - 1) * 3; i++) dart(0, 50);
      dart(0, 23);
      dart(0, 23);
      dart(0, 30);
      expect(c.darts.at(-1)?.bust).toBe(true);
      expect(c.rows[0]?.left).toBe(121);
      for (let i = 0; i < (size - 1) * 3; i++) dart(0, 50);
      dart(0, 23);
      dart(0, 23);
      dart(5, 30);
      expect(c.rows[0]?.left).toBe(0);
      expect(c.turn).toBe(2);
      for (let i = 0; i < (size - 1) * 3; i++) dart(0, 50);
      expect(c.winner).toBe(1);
      expect(c.turn).toBeNull();
    },
  );
  test(size + " classic sheets include upper bonus and all thirteen rows", () => {
    const rng = createRng(1),
      c: Contest = newContest("dice-sheet", seats, rng);
    if (c.game !== "dice-sheet") throw Error();
    for (let row = 0; row < 13; row++)
      for (const seat of seats) {
        expect(c.turn).toBe(seat);
        expect(
          playContest(
            c,
            { type: "roll" },
            { ...rng, range: () => (seat === 1 ? Math.min(row + 1, 6) : 1) },
          ),
        ).toBe(true);
        expect(playContest(c, { type: "score", row }, rng)).toBe(true);
      }
    expect(c.rows.map((p) => sheetScore(CLASSIC_SHEET, p.entries))).toEqual(
      seats.map((n) => (n === 1 ? 280 : 70)),
    );
    expect(c.turn).toBeNull();
    expect(c.winner).toBe(1);
  });
}

test("only tied leaders bowl again, in the original order", () => {
  const c: Contest = newContest("ten-pin-bowling", [3, 5, 1, 2, 4], createRng(1));
  if (c.game !== "ten-pin-bowling") throw Error();
  for (let i = 0; i < 40; i++) recordPins(c, [1, 5, 4].includes(c.turn!) ? 2 : 0, []);
  expect(c.order).toEqual([5, 1, 4]);
  for (const n of [4, 5, 5]) recordPins(c, n, []);
  expect(c.order).toEqual([1, 4]);
  recordPins(c, 4, []);
  recordPins(c, 5, []);
  expect(c.winner).toBe(4);
});
test("equal checkouts go to nearest bull and a larger finishing dart wins outright", () => {
  for (const same of [true, false]) {
    const rng = createRng(3),
      c: Contest = newContest("dart-board", [3, 5, 1], rng);
    if (c.game !== "dart-board") throw Error();
    const fire = (dy: number) => {
      c.phase = { x: 0, y: 0 };
      expect(playContest(c, { type: "dart", dx: 0, dy, travel: 100, held: 0, age: 0 }, rng)).toBe(
        true,
      );
    };
    c.rows[0]!.left = 20;
    c.rows[1]!.left = same ? 20 : 40;
    c.start = 20;
    fire(-50);
    fire(same ? -50 : -63);
    expect(c.turn).toBe(1);
    fire(-90);
    fire(-90);
    fire(-90);
    if (same) {
      expect(c.order).toEqual([3, 5]);
      expect(c.attempt).toBe(1);
      fire(-20);
      fire(-10);
    }
    expect(c.winner).toBe(5);
  }
});

test("round twelve ends after the last dart and equal lowest scores draw", () => {
  for (const tied of [true, false]) {
    const rng = createRng(7);
    const c: Contest = newContest("dart-board", [4, 2, 1, 3, 5], rng);
    if (c.game !== "dart-board") throw Error();
    const miss = { type: "dart", dx: 0, dy: -100, travel: 100, held: 0, age: 0 } as const;
    for (let i = 0; i < 179; i++) expect(playContest(c, miss, rng)).toBe(true);
    expect(c.round).toBe(12);
    expect(c.turn).toBe(5);
    expect(playContest(c, { ...miss, dy: tied ? -100 : -50 }, rng)).toBe(true);
    expect(c.turn).toBeNull();
    expect(c.winner).toBe(tied ? null : 5);
    expect(c.attempt).toBe(0);
  }
});

test("matching classic sheets draw and a used row cannot be overwritten", () => {
  const rng = { ...createRng(1), range: () => 4 };
  const c: Contest = newContest("dice-sheet", [3, 1, 5], rng);
  if (c.game !== "dice-sheet") throw Error();
  for (let row = 0; row < 13; row++)
    for (const seat of c.seats) {
      expect(c.turn).toBe(seat);
      expect(playContest(c, { type: "roll" }, rng)).toBe(true);
      if (row) expect(playContest(c, { type: "score", row: 0 }, rng)).toBe(false);
      expect(playContest(c, { type: "score", row }, rng)).toBe(true);
    }
  expect(c.turn).toBeNull();
  expect(c.winner).toBeNull();
});
