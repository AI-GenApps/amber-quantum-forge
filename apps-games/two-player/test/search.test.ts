import { expect, it } from "vitest";
import {
  highlight,
  recentGames,
  saveRecent,
  searchGames,
} from "../../two-player-shared/src/shell/search";
import { game } from "./helpers";

const games = ["Crossfire", "Double Fire", "Fire Ball", "Chess", "Tic Tac Toe"].map((name, i) =>
  game(i, "GT", { name }),
);
const names = (query: string) => searchGames(games, query).map((g) => g.name);

it("ranks name prefix, word prefix, substring, and also finds game types", () => {
  expect(names("Fi-Re")).toEqual(["Fire Ball", "Double Fire", "Crossfire"]);
  expect(names("ticTac")).toEqual(["Tic Tac Toe"]);
  expect(names("grid")).toHaveLength(5);
  expect(searchGames(games, "")).toBe(games);
  expect(highlight("Tic Tac Toe", "TIC-tac")).toEqual([0, 7]);
});
it("allows one insertion, omission, substitution or transposition on longer words", () => {
  for (const text of ["chesss", "ches", "chess", "chass", "cehss", "chss"])
    expect(names(text)).toEqual(["Chess"]);
  expect(names("chaxx")).toEqual([]);
  expect(names("chs")).toEqual([]);
});
it("stores only six unique game slugs in most recent order and supports removal", () => {
  saveRecent(["a", "b", "a", "c", "d", "e", "f", "g"]);
  expect(recentGames()).toEqual(["a", "b", "c", "d", "e", "f"]);
  saveRecent(["f", ...recentGames().filter((slug) => slug !== "c")]);
  expect(recentGames()).toEqual(["f", "a", "b", "d", "e"]);
  saveRecent([]);
  expect(recentGames()).toEqual([]);
});

it("distinguishes empty text from unsupported characters and folds accents", () => {
  expect(names("!!!")).toEqual([]);
  expect(names("  ")).toEqual([]);
  expect(names("棋")).toEqual([]);
  expect(names("chéss")).toEqual(["Chess"]);
  expect(highlight("Café", "cafe")).toEqual([0, 4]);
});
