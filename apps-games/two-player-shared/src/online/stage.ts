import type { PairGame, TableGame } from "@repo/duo-protocol/games";
import type { PerSeat, Seat } from "@web-games/two-player-core";

export type StageGame =
  | PairGame
  | TableGame
  | "sketch-guess"
  | "quiz-night"
  | "crazy-eights"
  | "housie"
  | "ludo"
  | "impostor"
  | "charades"
  | "snakes-ladders";
export interface StageInfo {
  turn: Seat | null;
  scores: PerSeat<number> | null;
}

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields =>
  typeof value === "object" && value !== null ? (value as Fields) : {};

const barScore: Partial<Record<StageGame, string>> = {
  "palm-slap": "scores",
  "bullseye-bow": "totals",
  "dart-board": "remaining",
  "bag-toss": "totals",
  "spot-kicks": "goals",
  "hammer-strike": "totals",
  "mole-pop": "scores",
  "timber-tap": "chopped",
  "block-hop": "pads",
  "reel-race": "points",
  "castle-smash": "points",
  "hoop-flap": "baskets",
  "beat-match": "points",
  "quick-shot": "points",
  "knife-toss": "points",
  "bow-rush": "targets",
  "quick-math": "scores",
  "sushi-snatch": "scores",
  "gobble-gators": "scores",
  "cash-grab": "banks",
  "fruit-slash": "scores",
  "frog-flies": "points",
  "cheese-dash": "scores",
  "car-clash": "hits",
  "brick-rally": "points",
  "table-tennis": "points",
  "pinball-duel": "points",
  "blade-toss": "points",
  "pair-flip": "pairs",
  "star-catcher": "stars",
  "dice-sheet": "totals",
  "dice-sheet-2": "totals",
  "common-symbol": "scores",
  "shield-fleet": "hits",
  dominoes: "scores",
  "tint-twist": "scores",
  truco: "scores",
  rummy: "scores",
  "crab-volley": "points",
};

function viewScores(key: string | undefined, view: Fields) {
  if (!key) return null;
  const pair = fields(view[key]);
  if (key === "pads") return scores(fields(pair.p1).points, fields(pair.p2).points);
  if ("p1" in pair) return scores(pair.p1, pair.p2);
  const own = key === "stars" ? fields(view.own).stars : (pair.own ?? pair.you);
  const rival = key === "stars" ? fields(view.rival).stars : pair.rival;
  if (view.you === "p1") return scores(own, rival);
  if (view.you === "p2") return scores(rival, own);
  return null;
}

function scores(p1: unknown, p2: unknown) {
  return typeof p1 === "number" && typeof p2 === "number" ? { p1, p2 } : null;
}

export function stageInfo(slug: StageGame, value: unknown): StageInfo {
  const view = fields(value);
  const actor = [view.turn, view.thrower, view.shooter, view.turnSeat, view.active].find(
    (a) => a === "p1" || a === "p2",
  );
  return {
    turn: actor ?? null,
    scores: viewScores(barScore[slug], view),
  };
}

export function finalTally(value: unknown) {
  const view = fields(value);
  for (const key of [
    "stores",
    "counts",
    "scores",
    "score",
    "totals",
    "points",
    "goals",
    "baskets",
    "hits",
    "targets",
    "count",
    "across",
    "down",
    "remaining",
    "cupsLeft",
    "stars",
  ]) {
    const pair = viewScores(key, view);
    if (!pair) continue;
    const unit = key === "remaining" ? "remaining" : key === "cupsLeft" ? "cups" : "";
    return { pair, unit };
  }
  const own = fields(view.me).count;
  const rival = fields(view.rival).count;
  const pair = view.you === "p1" ? scores(own, rival) : scores(rival, own);
  return pair ? { pair, unit: "" } : null;
}
