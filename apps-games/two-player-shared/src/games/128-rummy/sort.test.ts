import { describe, expect, it } from "vitest";
import { arrange, bySuit, closer } from "./sort";

// Ids: swords 0 to 9, clubs 10 to 19, coins 20 to 29, cups 30 to 39; 1 to 7, then J, Q and K.
describe("rummy hand order", () => {
  it("shows the best seven of eight, and the card to go with the loose ones", () => {
    const shown = arrange([0, 10, 20, 21, 22, 23, 35, 9]);
    expect(shown.groups).toEqual([
      [0, 10, 20],
      [21, 22, 23],
    ]);
    expect(shown.spare).toBe(9);
    expect(shown.loose).toEqual([35, 9]);
    expect(shown.points).toBe(6);
  });

  it("keeps seven cards as they group", () => {
    expect(arrange([0, 1, 2, 13, 24, 35, 9])).toMatchObject({ groups: [[0, 1, 2]], spare: null });
  });

  it("sorts by suit, ace to king", () => {
    expect(bySuit([39, 0, 20, 9])).toEqual([0, 9, 20, 39]);
  });

  it("puts down the card that leaves seven in a run, else the fewest points", () => {
    expect(closer([20, 21, 22, 23, 24, 25, 26, 0], [0, 20])).toBe(0);
    expect(closer([0, 10, 20, 21, 22, 23, 4, 9], [4, 9])).toBe(9);
  });
});
