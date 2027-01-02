import { expect, it } from "vitest";
import { ROOM_GAMES } from "../../two-player-shared/src/catalog";
import {
  byPopularity,
  countryOf,
  popularGames,
  popularTitle,
} from "../../two-player-shared/src/catalog/popular";
import { ALIASES } from "../../two-player-shared/src/shell/aliases";
import { searchGames } from "../../two-player-shared/src/shell/search";

const top = (country: string | null, count = 3) =>
  popularGames(ROOM_GAMES, country)
    .slice(0, count)
    .map((game) => game.slug);
const found = (query: string) => searchGames(ROOM_GAMES, query).map((game) => game.slug);

it("reads the country from the time zone first, then the language", () => {
  expect(countryOf("Asia/Calcutta", "en-US")).toBe("IN");
  expect(countryOf("America/Argentina/Ushuaia", "es")).toBe("AR");
  expect(countryOf("Australia/Perth", "en-GB")).toBe("AU");
  expect(countryOf("UTC", "pt-BR")).toBe("BR");
  expect(countryOf("UTC", "zh-Hant-TW")).toBe("TW");
  expect(countryOf(undefined, "en")).toBeNull();
});

it("finds Impostor by other names, without showing them", () => {
  for (const query of ["impostor", "undercover", "infiltrado"])
    expect(found(query)[0]).toBe("impostor");
});

it("finds Charades by other names, without showing them", () => {
  for (const query of ["heads up", "mime", "mimica"]) expect(found(query)[0]).toBe("charades");
});

it("puts a country's best known games first and keeps every game once", () => {
  expect(top("IN", 4)).toEqual(["ludo", "chess", "carrom", "housie"]);
  expect(top("US", 2)).toEqual(["chess", "four-in-a-row"]);
  expect(top("CO", 2)).toEqual(["ludo", "chess"]);
  expect(top("IS")).toEqual(top(null));
  const ordered = byPopularity(ROOM_GAMES, "IN");
  expect(ordered).toHaveLength(ROOM_GAMES.length);
  expect(new Set(ordered).size).toBe(ROOM_GAMES.length);
  expect(popularTitle("IN")).toBe("Popular in India");
  expect(popularTitle("US")).toBe("Popular in the United States");
  expect(popularTitle("IS")).toBe("Popular games");
});

it("names only games that exist", () => {
  const slugs = new Set(ROOM_GAMES.map((game) => game.slug));
  expect(Object.keys(ALIASES).filter((slug) => !slugs.has(slug))).toEqual([]);
  for (const country of "US CA ZA IN PK ID PH TH VN JP KR CN BR AR CO MX ES IT FR DE PL RU TR SA NG KE".split(
    " ",
  ))
    expect(popularGames(ROOM_GAMES, country).length).toBeGreaterThanOrEqual(13);
});

it.each([
  ["yahtzee", "dice-sheet"],
  ["Battleship", "fleet-hunt"],
  ["connect 4", "four-in-a-row"],
  ["othello", "reversi"],
  ["draughts", "checkers"],
  ["tambola", "housie"],
  ["bingo", "housie"],
  ["uno", "tint-twist"],
  ["domino", "dominoes"],
  ["домино", "dominoes"],
  ["colour match", "tint-twist"],
  ["five in a row", "gomoku"],
  ["五子棋", "gomoku"],
  ["오목", "gomoku"],
  ["cinco em linha", "gomoku"],
  ["5 en raya", "gomoku"],
  ["5 en línea", "gomoku"],
  ["5 en linea", "gomoku"],
  ["5 em linha", "gomoku"],
  ["envido", "truco"],
  ["truco paulista", "truco"],
  ["chinchon", "rummy"],
  ["gin rummy", "rummy"],
  ["रमी", "rummy"],
  ["poker", "poker"],
  ["parchís", "ludo"],
  ["ajedrez", "chess"],
  ["шахматы", "chess"],
  ["लूडो", "ludo"],
  ["chess", "chess"],
  ["ludo", "ludo"],
])("finds %s", (query, slug) => {
  expect(found(query)[0]).toBe(slug);
});

it("still finds the room game under the same name", () => {
  expect(found("uno")).toEqual(expect.arrayContaining(["tint-twist", "crazy-eights"]));
});

it("finds every football and basketball game", () => {
  expect(found("football")).toEqual(
    expect.arrayContaining(["mini-soccer", "flick-soccer", "spot-kicks"]),
  );
  expect(found("basketball")).toContain("hoops-duel");
});
