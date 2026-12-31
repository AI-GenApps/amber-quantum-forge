import { expect, test } from "vitest";
import { pairGames } from "./games";
import { decode, pictureKey, project, streams } from "./stream";

test("only reviewed audience games may project", () => {
  expect(pairGames.filter(streams).sort()).toEqual([
    "air-hockey",
    "carrom",
    "circuit-cars",
    "mini-soccer",
    "pool-8",
    "rock-paper-scissors",
    "track-racers",
  ]);
  expect(streams("constructor")).toBe(false);
  expect(decode({ game: "fleet-hunt", view: { you: "p1" } })).toBeUndefined();
});
test("choices never enter the picture until reveal", () => {
  const view = {
    phase: "pick",
    own: "rock",
    rivalLocked: true,
    beat: 2,
    past: ["paper"],
    revealed: { p1: "rock", p2: "scissors" },
  };
  const state = {
    view,
    phase: "playing" as const,
    round: 1,
    scores: { p1: 0, p2: 0 },
    tick: 3,
    countdown: 0,
    winner: null,
    revision: 0,
  };
  const picture = () => project("rock-paper-scissors", "0".repeat(64), state);
  expect(picture()?.view).toEqual({ locked: [true, true], beat: 2, revealed: null });
  const locked = picture()!;
  for (const own of ["rock", "paper", "scissors"]) {
    view.own = own;
    expect(picture()).toEqual(locked);
  }
  expect(pictureKey({ ...locked, tick: 9 })).toBe(pictureKey(locked));
  expect(pictureKey({ ...locked, countdown: 59 })).toBe(pictureKey({ ...locked, countdown: 1 }));
  expect(pictureKey({ ...locked, countdown: 61 })).not.toBe(
    pictureKey({ ...locked, countdown: 1 }),
  );
  view.phase = "reveal";
  view.beat = 0;
  expect(picture()?.view).toEqual({ locked: [true, true], beat: 0, revealed: view.revealed });
});
