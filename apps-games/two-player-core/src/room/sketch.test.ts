import { createRng } from "@web-games/kit/rng";
import { expect, test } from "vitest";
import { applyInk, clear, fullCanvas, limit, undo } from "./ink";
import {
  drawer,
  matchWord,
  newSketch,
  sketchInput,
  sketchView,
  tickSketch,
  validSketch,
} from "./sketch";

function start(n = 3) {
  const seats = Array.from({ length: n }, (_, i) => i + 1);
  const bank = Array.from({ length: 3 }, (_, level) =>
    Array.from({ length: 10 }, (_, i) => "long word" + i + level),
  );
  const c = newSketch(seats, createRng(1), bank, []);
  tickSketch(c, seats, 0);
  return c;
}
test.each([3, 4, 5])("%i seats draw twice, timeouts choose first, tied leaders draw", (n) => {
  const c = start(n);
  let now = 0;
  const order = [];
  for (let i = 0; i < 2 * n; i++) {
    order.push(drawer(c));
    expect(c.phase).toBe("pick");
    expect(sketchView(c, drawer(c)).choices).toHaveLength(3);
    now += 10000;
    tickSketch(c, c.seats, now);
    expect(c.phase).toBe("draw");
    expect(c.choice).toBe(0);
    now += 60000;
    tickSketch(c, c.seats, now);
    expect(c.phase).toBe("reveal");
    now += 5000;
    tickSketch(c, c.seats, now);
  }
  expect(order).toEqual([...c.seats, ...c.seats]);
  expect(c.winner).toBeNull();
  expect(validSketch(c, true)).toBe(true);
});
test("normalization, simple plurals and single edit feedback", () => {
  for (const g of ["Àir-plane!", "planes", "aero plane", "Plane!"])
    expect(matchWord(["aeroplane", "airplane", "plane"], g)).toBe("right");
  for (const g of ["mang", "mengo", "manggo"]) expect(matchWord(["mango"], g)).toBe("Very close!");
  for (const g of ["mangoes", "mangos"]) expect(matchWord(["mango"], g)).toBe("right");
  expect(matchWord(["cherry"], "cherries")).toBe("right");
  expect(matchWord(["kite"], "kit")).toBe("Try again");
  expect(matchWord(["mango"], "mxxxx")).toBe("Try again");
});
test("server hints, speed points, misses, early close and exact deadlines", () => {
  const c = start(4);
  expect(sketchInput(c, 2, { pick: 0 }, 1)).toBe(false);
  expect(sketchInput(c, 1, { pick: 2 }, 1)).toBe(true);
  const guess = sketchView(c, 1).word!;
  expect(sketchInput(c, 1, { guess }, 1)).toBe(false);
  expect(sketchInput(c, 2, { guess }, 1)).toBe(true);
  expect(sketchInput(c, 2, { guess }, 2)).toBe(false);
  for (const [at, n] of [
    [30000, 0],
    [30001, 1],
    [45000, 1],
    [45001, 2],
  ] as const) {
    tickSketch(c, c.seats, at);
    expect(sketchView(c).mask.replace(/[ _]/g, "")).toHaveLength(n);
  }
  expect(sketchInput(c, 4, { guess }, 60001)).toBe(false);
  expect(sketchInput(c, 3, { guess }, 45001)).toBe(true);
  tickSketch(c, [1, 2, 3], 45001);
  expect(c.phase).toBe("reveal");
  expect(c.rows.map((r) => r.points)).toEqual([540, 1000, 630, 0]);
});
test("drawer absence, grace, zero points and waiting for two", () => {
  const c = start();
  tickSketch(c, c.seats, 10000);
  sketchInput(c, 2, { guess: sketchView(c, 1).word! }, 10001);
  tickSketch(c, [2, 3], 11000);
  tickSketch(c, c.seats, 20999);
  expect(c.offlineAt).toBe(0);
  tickSketch(c, [2, 3], 21000);
  tickSketch(c, [2, 3], 31000);
  expect(c.skipped).toBe(true);
  expect(c.rows.map((r) => r.points)).toEqual([0, 0, 0]);
  expect(tickSketch(c, [2], 36000)).toBeUndefined();
  expect(c.phase).toBe("waiting");
  expect(tickSketch(c, [2, 3], 40000)).toBe(50000);
});
test("delta replay keeps strokes and undoable clear bounded", () => {
  const a = [-1, 12, 34, -27, 123];
  expect(applyInk(a, [456, undo])).toEqual(a.slice(0, 3));
  expect(applyInk(a, [clear, -2, 7, undo, undo])).toEqual(a);
  const full = applyInk([], [-1, ...Array(limit + 3).fill(123)]);
  expect(fullCanvas(full)).toBe(true);
  expect(applyInk(full, [undo])).toEqual([]);
  expect(fullCanvas(applyInk(full, [clear]))).toBe(false);
  expect(applyInk(full, [clear, undo])).toEqual(full);
});
test("short clues and neighbouring words do not score by similarity or substring", () => {
  expect(matchWord(["boat"], "goat")).toBe("Try again");
  expect(matchWord(["cat"], "caterpillar")).toBe("Try again");
  expect(matchWord(["house"], "mouse")).toBe("Very close!");
  expect(matchWord(["cricket bat"], "bat")).toBe("Try again");
});
