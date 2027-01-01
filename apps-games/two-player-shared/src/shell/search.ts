import { type GameEntry, kindText } from "../catalog";
import { ALIASES } from "./aliases";

/** Letters and digits only, without accents, in any script. */
export const searchKey = (text: string) =>
  text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
export const gameType = (game: GameEntry) => kindText[game.archetype];

function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length));
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

/** The shown name ranks first, then the English one and the aliases. */
function rank(game: GameEntry, key: string) {
  const shown = rankName(game.name, game, key);
  if (!game.english || game.english === game.name) return shown;
  const english = rankName(game.english, game, key);
  return shown < 0 || english < 0 ? Math.max(shown, english) : Math.min(shown, english);
}

function rankName(title: string, game: GameEntry, key: string) {
  const name = searchKey(title);
  if (name.startsWith(key)) return 0;
  const words = title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  if (name.includes(key)) {
    let offset = 0;
    for (const word of words) {
      if (name.startsWith(key, offset)) return 1;
      offset += word.length;
    }
    return 2;
  }
  const aliases = (ALIASES[game.slug] ?? []).map(searchKey);
  if (aliases.includes(key)) return 2;
  if (key.length >= 3 && aliases.some((alias) => alias.startsWith(key))) return 3;
  if (searchKey(gameType(game)).includes(key)) return 4;
  return key.length >= 4 && [name, ...words].some((word) => near(word, key)) ? 5 : -1;
}

export function searchGames(games: readonly GameEntry[], query: string) {
  const key = searchKey(query);
  if (!key) return query === "" ? games : [];
  return games
    .map((game) => ({ game, rank: rank(game, key) }))
    .filter((hit) => hit.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((hit) => hit.game);
}

export function highlight(text: string, query: string) {
  const key = searchKey(query);
  if (!key) return;
  const letters = [...text.matchAll(/[\p{L}0-9]\p{M}*/gu)].filter((letter) => searchKey(letter[0]));
  const name = searchKey(text);
  let start = name.indexOf(key);
  let length = key.length;
  if (start < 0 && key.length >= 4) {
    const word = [...text.matchAll(/[a-z0-9]+/gi)].find((m) => near(searchKey(m[0]), key));
    if (word) return [word.index, word.index + word[0].length] as const;
    if (near(name, key)) {
      start = 0;
      length = name.length;
    }
  }
  const first = letters[start],
    last = letters[start + length - 1];
  if (first && last) return [first.index, last.index + last[0].length] as const;
}

const storageKey = "duo.search.games";
export function recentGames(): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(data))
      return [...new Set(data.filter((slug): slug is string => typeof slug === "string"))].slice(
        0,
        6,
      );
  } catch {
    return [];
  }
  return [];
}
export function saveRecent(slugs: string[]) {
  const next = [...new Set(slugs)].slice(0, 6);
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}
