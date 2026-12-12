import {
  addDays,
  createGame,
  formatDate,
  MAX_STARS,
  medallionsFor,
  mulberry32,
  nextInt,
  PERSONAS,
  PUZZLES,
  type PuzzleResult,
  parseFen,
  RATING_FLOOR,
  START_FEN,
  totalStars,
  WHITE,
} from "@web-games/chess-core";
import { type AppDesign, isAppDesign } from "../design/types";
import { readUnlocked } from "../save/sections";
import type { ChessSave } from "../save/types";
import type { Services } from "../services";
import { selectAppDesign } from "../state/actions";

export const QA_MARKER = "ch-dev-qa-helper-v1";

const QA_MAX_RATING = 3000;
const QA_MAX_STREAK = 999;
const QA_MAX_PLIES = 240;

export interface QaOverrides {
  reset: boolean;
  stars?: number;
  rating?: number;
  streak?: number;
  onboarded?: boolean;
  design?: AppDesign;
  fen?: string;
  /** Resume a vs-AI game that already has this many plies (rounded down to an even number). */
  plies?: number;
}

const whole = (raw: string): number | null => (/^\d{1,4}$/.test(raw) ? Number(raw) : null);

export const parseQaParams = (search: string): QaOverrides => {
  const out: QaOverrides = { reset: false };
  const raw = new URLSearchParams(search).get("qa");
  if (raw === null) return out;
  for (const part of raw.split(",")) {
    const [key = "", value = ""] = part.split(":");
    if (key === "reset") out.reset = value === "1";
    else if (key === "onboarded") out.onboarded = value !== "0";
    else if (key === "design" && isAppDesign(value)) out.design = value;
    else if (key === "plies") {
      const number = whole(value);
      if (number !== null) out.plies = Math.min(number, QA_MAX_PLIES) & ~1;
    } else if (key === "fen") {
      const text = value.replaceAll("_", " ");
      if (parseFen(text).ok) out.fen = text;
    } else if (key === "stars" || key === "rating" || key === "streak") {
      const number = whole(value);
      if (number === null) continue;
      if (key === "stars") out.stars = Math.min(number, MAX_STARS);
      if (key === "rating") out.rating = Math.min(Math.max(number, RATING_FLOOR), QA_MAX_RATING);
      if (key === "streak") out.streak = Math.min(number, QA_MAX_STREAK);
    }
  }
  return out;
};

export const starResults = (total: number): Record<string, PuzzleResult> => {
  const results: Record<string, PuzzleResult> = {};
  let left = Math.max(0, Math.min(total, MAX_STARS));
  for (const puzzle of PUZZLES) {
    if (left <= 0) break;
    const stars = Math.min(3, left) as 1 | 2 | 3;
    results[puzzle.id] = { stars, bestSeconds: null, attempts: 1, wrongMoves: 0 };
    left -= stars;
  }
  return results;
};

/** A deterministic, legal game of exactly `plies` plies (retries seeds that end early). */
export const longGameSans = (plies: number, fen: string = START_FEN): string[] => {
  for (let seed = 7; seed < 400; seed += 1) {
    const rng = mulberry32(seed);
    const game = createGame(fen);
    const sans: string[] = [];
    while (sans.length < plies) {
      const legal = game.legalMoves();
      if (legal.length === 0) break;
      const move = legal[nextInt(rng, legal.length)];
      if (move === undefined) break;
      const result = game.play(move);
      if (!result.ok) break;
      sans.push(result.entry.san);
      if (game.status().kind !== "playing" && game.status().kind !== "check") break;
    }
    if (sans.length === plies) return sans;
  }
  return [];
};

export const applyOverrides = (
  save: ChessSave,
  qa: QaOverrides,
  today: ReturnType<Services["today"]>,
): ChessSave => {
  let next = save;
  if (qa.stars !== undefined) {
    const puzzles = starResults(qa.stars);
    next = { ...next, puzzles, unlocked: readUnlocked(next.unlocked, totalStars(puzzles)) };
  }
  if (qa.rating !== undefined) {
    next = {
      ...next,
      rating: { ...next.rating, rating: qa.rating, peak: Math.max(next.rating.peak, qa.rating) },
    };
  }
  if (qa.streak !== undefined) {
    const streak = qa.streak;
    next = {
      ...next,
      daily: {
        ...next.daily,
        streak: {
          ...next.daily.streak,
          current: streak,
          longest: Math.max(next.daily.streak.longest, streak),
          lastDay: streak > 0 ? formatDate(addDays(today, -1)) : null,
          medallions: medallionsFor(streak),
        },
      },
    };
  }
  if (qa.onboarded !== undefined) next = { ...next, onboardingDone: qa.onboarded };
  if (qa.design !== undefined) next = selectAppDesign(next, qa.design);
  if (qa.fen !== undefined) {
    next = {
      ...next,
      game: {
        mode: "pass",
        opponent: null,
        playerColor: WHITE,
        initialFen: qa.fen,
        moves: [],
        hintsUsed: 0,
        takebacks: 0,
        seed: 1,
        startedOn: formatDate(today),
        clock: null,
        faceToFace: false,
      },
    };
  }
  if (qa.plies !== undefined && qa.plies > 0) {
    const initialFen = qa.fen ?? START_FEN;
    next = {
      ...next,
      game: {
        mode: "ai",
        opponent: PERSONAS[0]?.id ?? null,
        playerColor: WHITE,
        initialFen,
        moves: longGameSans(qa.plies, initialFen),
        hintsUsed: 0,
        takebacks: 0,
        seed: 1,
        startedOn: formatDate(today),
        clock: null,
        faceToFace: false,
      },
    };
  }
  return next;
};

export const applyQaParams = async (services: Services, search: string): Promise<boolean> => {
  const qa = parseQaParams(search);
  const touched =
    qa.stars !== undefined ||
    qa.rating !== undefined ||
    qa.streak !== undefined ||
    qa.onboarded !== undefined ||
    qa.design !== undefined ||
    qa.fen !== undefined ||
    qa.plies !== undefined;
  if (!qa.reset && !touched) return false;
  if (qa.reset) await services.reset();
  if (touched) {
    services.store.update((save) => applyOverrides(save, qa, services.today()));
    await services.store.flush();
  }
  console.info(`[${QA_MARKER}] applied`, qa);
  return true;
};
