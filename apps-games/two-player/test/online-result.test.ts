import { pairGames, tables } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import { expect, it } from "vitest";
import { CATALOG, findGame, loadGame } from "../../two-player-shared/src/catalog";
import { Match } from "../../two-player-shared/src/online/match";
import { matchResult, outcome } from "../../two-player-shared/src/online/names";

it.each([
  ["mancala", "stores", 24, 24],
  ["spot-kicks", "goals", 5, 4],
  ["court-hop", "score", 5, 0],
  ["palm-slap", "scores", 5, 4],
] as const)("%s shows the game tally in seat order", (_slug, key, p1, p2) => {
  const state = {
    round: 1,
    winner: p1 === p2 ? ("draw" as const) : ("p1" as const),
    scores: { p1: Number(p1 !== p2), p2: 0 },
    view: { [key]: { p1, p2 } },
  };
  expect(matchResult(state, "p1")).toBe(p1 === p2 ? "Draw 24–24" : `You win! ${p1}–${p2}`);
  expect(matchResult(state, "p2", "River")).toBe(
    p1 === p2 ? "Draw 24–24" : `River wins! ${p2}–${p1}`,
  );
});

it.each(pairGames)("%s names rounds or uses the projected game score", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error(slug);
  const mod = await loadGame(entry);
  const host = new Match(
    slug,
    "p1",
    1,
    () => {},
    () => {},
    mod,
  );
  host.start();
  host.stop();
  if (!host.state) throw Error(slug);
  const single = mod.core.match.pointsToWin === 1 || mod.core.match.maxRounds === 1;
  const state = {
    ...host.state,
    round: single ? 1 : 4,
    scores: { p1: single ? 1 : 3, p2: single ? 0 : 1 },
    winner: "p1" as const,
  };
  const text = matchResult(state, "p1");
  if (!single) expect(text).toBe("You win! 3–1 in rounds");
  else if (["super-tic-tac-toe", "pool-8", "bamboo-slice", "circuit-cars"].includes(slug))
    expect(text).toBe("You win!");
  else if (slug === "dart-board") expect(text).toBe("You win! 301–301 remaining");
  else if (slug === "reversi") expect(text).toBe("You win! 2–2");
  else if (slug === "cup-toss") expect(text).toBe("You win! 6–6 cups left");
  else expect(text).toBe("You win! 0–0");
});

it.each([
  ...tables,
  manifest.game,
])("%s names table winners without inventing a round tally", () => {
  expect(outcome({ mine: true, name: "River" })).toBe("You win!");
  expect(outcome({ mine: false, name: "River" })).toBe("River wins!");
  expect(outcome()).toBe("Draw");
});
