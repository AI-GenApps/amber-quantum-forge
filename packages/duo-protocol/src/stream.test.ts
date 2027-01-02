import { expect, test } from "vitest";
import { pairGames } from "./games";
import { decode, pictureKey, project, streams } from "./stream";

test("only reviewed audience games may project", () => {
  expect(pairGames.filter(streams).sort()).toEqual([
    "air-hockey",
    "bag-toss",
    "bamboo-slice",
    "beach-ball",
    "beat-match",
    "beetle-ball",
    "blade-toss",
    "block-hop",
    "brick-rally",
    "bullseye-bow",
    "bumper-arena",
    "cab-dash",
    "cannon-duel",
    "car-clash",
    "carrom",
    "castle-smash",
    "cheese-dash",
    "circuit-cars",
    "cop-and-robber",
    "court-hop",
    "crab-volley",
    "cracking-ice",
    "critter-stack",
    "crown-chase",
    "cup-toss",
    "fish-dash",
    "flick-soccer",
    "flip-runner",
    "flip-wrestle",
    "flow-hoops",
    "frog-flies",
    "hammer-strike",
    "hoop-flap",
    "hoops-duel",
    "ice-waddle",
    "mini-golf",
    "mini-soccer",
    "mole-pop",
    "pinball-duel",
    "pool-8",
    "power-kick-golf",
    "putt-shot",
    "rag-kick",
    "reel-race",
    "road-dodge",
    "rock-paper-scissors",
    "rocket-barrage",
    "shield-fleet",
    "sling-puck",
    "snow-fight",
    "spike-flap",
    "spike-grid",
    "spinner-bowl",
    "splat-race",
    "spot-kicks",
    "stampede",
    "star-catcher",
    "table-tennis",
    "tank-duel",
    "timber-tap",
    "track-racers",
    "wheelie",
    "wobble-stack",
  ]);
  expect(streams("constructor")).toBe(false);
  for (const game of [
    "fleet-hunt",
    "mystery-faces",
    "animal-quiz",
    "topping-memory",
    "dominoes",
    "tint-twist",
    "truco",
    "rummy",
  ])
    expect(streams(game)).toBe(false);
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
  expect(decode(locked)).toEqual(locked);
  for (const game of [
    "fleet-hunt",
    "mystery-faces",
    "animal-quiz",
    "topping-memory",
    "dominoes",
    "tint-twist",
    "truco",
    "rummy",
  ])
    expect(decode({ ...locked, game })).toBeUndefined();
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
