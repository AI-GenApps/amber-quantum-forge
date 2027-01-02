import { isTable, minPlayers } from "@repo/duo-protocol/games";
import type { GameEntry } from "../catalog";
import { enabled } from "./flags";

const turns = new Set(
  "crazy-eights,card-chase,mystery-faces,wall-dash,super-tic-tac-toe,dice-sheet,backgammon,tic-tac-toe,pair-flip,checkers,bubble-nim,mancala,dot-bloom,snakes-ladders,chess,dots-and-boxes,dice-sheet-2,reversi,shut-the-box,fleet-hunt,animal-quiz,four-in-a-row,dominoes,tint-twist,gomoku,truco,rummy".split(
    ",",
  ),
);
export const hidden = new Set([
  "card-chase",
  "pair-flip",
  "mystery-faces",
  "animal-quiz",
  "fleet-hunt",
  "dominoes",
  "tint-twist",
  "truco",
  "rummy",
  "housie",
  "sketch-guess",
  "quiz-night",
  "impostor",
  "charades",
  "crazy-eights",
  "poker",
]);
export function capabilities(entry: GameEntry, flags?: string) {
  const privateInformation = hidden.has(entry.slug);
  const group =
    (entry.roomOnly || entry.slug === "snakes-ladders" || entry.slug === "poker") &&
    import.meta.env.VITE_DUO_PARTY === "true";
  const multiple =
    (isTable(entry.slug) && import.meta.env.VITE_DUO_PARTY === "true") ||
    (entry.roomOnly && group) ||
    (!privateInformation && (group || enabled(entry.slug, flags)));
  return {
    local: !entry.roomOnly,
    bot: entry.hasBot,
    privateInformation,
    multiple,
    minPlayers: minPlayers(entry.slug),
    maxPlayers: entry.roomOnly ? entry.maxPlayers : group ? 5 : 2,
    kind: entry.slug === "ludo" || turns.has(entry.slug) ? "turn" : "realtime",
  };
}
export function compatible(entry: GameEntry, players: number, common: readonly string[]) {
  const c = capabilities(entry);
  return (
    c.multiple && players >= c.minPlayers && players <= c.maxPlayers && common.includes(entry.slug)
  );
}
