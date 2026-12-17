import { describe, expect, it } from "vitest";
import { FRAMES } from "./constants";
import { MAX_SCORE, nextRoll, scoreCard, totalOf } from "./scoring";

const totals = (rolls: number[]) => scoreCard(rolls).map((card) => card.total);
const marks = (rolls: number[]) => scoreCard(rolls).map((card) => card.mark);

describe("79 ten pin bowling: scoring", () => {
  it("has an empty card at the start", () => {
    expect(scoreCard([])).toHaveLength(FRAMES);
    expect(totals([])).toEqual([null, null, null, null]);
    expect(marks([])).toEqual(["pending", "pending", "pending", "pending"]);
    expect(totalOf([])).toBe(0);
  });

  it("scores open frames by their pins", () => {
    const rolls = [3, 4, 2, 5, 1, 1, 0, 9];
    expect(totals(rolls)).toEqual([7, 14, 16, 25]);
    expect(marks(rolls)).toEqual(["open", "open", "open", "open"]);
    expect(totalOf(rolls)).toBe(25);
  });

  it("keeps the total of a frame pending while it has rolls to come", () => {
    expect(totals([3])).toEqual([null, null, null, null]);
    expect(marks([3])).toEqual(["pending", "pending", "pending", "pending"]);
    expect(totals([3, 4, 5])).toEqual([7, null, null, null]);
    expect(totalOf([3, 4, 5])).toBe(7);
  });

  it("adds the next roll to a spare and the next two to a strike", () => {
    expect(totals([7, 3, 4, 2])).toEqual([14, 20, null, null]);
    expect(marks([7, 3, 4, 2])).toEqual(["spare", "open", "pending", "pending"]);
    expect(totals([10, 4, 2, 1, 1])).toEqual([16, 22, 24, null]);
    expect(marks([10, 4, 2])).toEqual(["strike", "open", "pending", "pending"]);
    expect(totalOf([10, 4, 2, 1, 1])).toBe(24);
  });

  it("waits for the bonus rolls of a spare or a strike", () => {
    expect(totals([7, 3])).toEqual([null, null, null, null]);
    expect(totals([10])).toEqual([null, null, null, null]);
    expect(totals([10, 4])).toEqual([null, null, null, null]);
    expect(totals([10, 10, 4])).toEqual([24, null, null, null]);
    expect(totalOf([10, 10, 4])).toBe(24);
  });

  it("lets strikes carry through the next frames", () => {
    expect(totals([10, 10, 10, 10, 10, 10])).toEqual([30, 60, 90, 120]);
    expect(marks([10, 10, 10, 10, 10, 10])).toEqual(["strike", "strike", "strike", "strike"]);
  });

  it("scores a perfect game as 120: four strikes and two bonus strikes", () => {
    const perfect = [10, 10, 10, 10, 10, 10];
    expect(totalOf(perfect)).toBe(MAX_SCORE);
    expect(MAX_SCORE).toBe(120);
  });

  it("gives the last frame two bonus rolls after a strike and one after a spare", () => {
    const early = [0, 0, 0, 0, 0, 0];
    expect(totals([...early, 10, 3, 4])).toEqual([0, 0, 0, 17]);
    expect(marks([...early, 10, 3, 4])).toEqual(["open", "open", "open", "strike"]);
    expect(totals([...early, 6, 4, 9])).toEqual([0, 0, 0, 19]);
    expect(marks([...early, 6, 4, 9])).toEqual(["open", "open", "open", "spare"]);
    expect(totals([...early, 6, 3])).toEqual([0, 0, 0, 9]);
    expect(marks([...early, 6, 3])).toEqual(["open", "open", "open", "open"]);
    expect(totals([...early, 10, 3])).toEqual([0, 0, null, null].map((v, i) => (i < 3 ? 0 : v)));
    expect(marks([...early, 10, 3])).toEqual(["open", "open", "open", "pending"]);
    expect(totals([...early, 6, 4])).toEqual([0, 0, 0, null]);
  });

  it("scores a strike then a spare then an open frame, then a spare in the last frame", () => {
    expect(totals([10, 5, 5, 3, 2, 8, 2])).toEqual([20, 33, 38, null]);
    expect(totals([10, 5, 5, 3, 2, 8, 2, 4])).toEqual([20, 33, 38, 52]);
  });

  it("ignores rolls beyond the end of the card", () => {
    const rolls = [0, 0, 0, 0, 0, 0, 3, 4, 9, 9];
    expect(scoreCard(rolls)[3]?.rolls).toEqual([3, 4]);
    expect(nextRoll(rolls)).toBeNull();
  });

  it("says what is rolled next and whether the rack is full", () => {
    expect(nextRoll([])).toEqual({ frame: 0, rollNo: 0, fresh: true });
    expect(nextRoll([3])).toEqual({ frame: 0, rollNo: 1, fresh: false });
    expect(nextRoll([3, 4])).toEqual({ frame: 1, rollNo: 0, fresh: true });
    expect(nextRoll([10])).toEqual({ frame: 1, rollNo: 0, fresh: true });
    expect(nextRoll([10, 10, 10])).toEqual({ frame: 3, rollNo: 0, fresh: true });
  });

  it("walks the last frame: a strike gives fresh racks, a miss after it keeps the leave", () => {
    const early = [0, 0, 0, 0, 0, 0];
    expect(nextRoll([...early, 10])).toEqual({ frame: 3, rollNo: 1, fresh: true });
    expect(nextRoll([...early, 10, 10])).toEqual({ frame: 3, rollNo: 2, fresh: true });
    expect(nextRoll([...early, 10, 6])).toEqual({ frame: 3, rollNo: 2, fresh: false });
    expect(nextRoll([...early, 10, 6, 4])).toBeNull();
    expect(nextRoll([...early, 4])).toEqual({ frame: 3, rollNo: 1, fresh: false });
    expect(nextRoll([...early, 4, 6])).toEqual({ frame: 3, rollNo: 2, fresh: true });
    expect(nextRoll([...early, 4, 6, 8])).toBeNull();
    expect(nextRoll([...early, 4, 5])).toBeNull();
    expect(nextRoll([...early, 10, 10, 10])).toBeNull();
  });
});
