import { createRng } from "@web-games/kit/rng";
import { newContest } from "@web-games/two-player-core/room";
import { expect, test } from "vitest";
import { recent } from "./display";

test("clearing ten after a gutter is a spare, including on the last bonus ball", () => {
  const view = newContest("ten-pin-bowling", [1, 2], createRng(1));
  if (view.game !== "ten-pin-bowling") throw Error();
  const swipe = { type: "roll", x: 0, dx: 0, dy: -180, curve: 0, speed: 1600 } as const;
  const last = { seat: 1, before: view.standing, swipe, pins: 10 };
  const call = (rolls: number[], attempt = 0, tie: number | null = null) => {
    view.rows[0]!.rolls = rolls;
    view.rows[0]!.tie = tie;
    return recent({ ...view, last, attempt }, String);
  };
  expect(call([10])).toBe("1 · Strike!");
  expect(call([0, 10])).toBe("1 · Spare!");
  expect(call([10, 10, 10, 10, 0, 10], 1)).toBe("1 · Spare!");
  expect(call([10, 10, 10, 10, 0, 10], 1, 10)).toBe("1 · Strike!");
});
