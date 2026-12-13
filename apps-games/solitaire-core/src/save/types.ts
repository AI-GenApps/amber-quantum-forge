import type { DailyResults } from "../progress/daily";
import type { DealStars } from "../progress/stars";
import type { StatsMap } from "../progress/stats";
import type { StreakState } from "../progress/streak";
import type { VariantId } from "../types";

export const SAVE_KEY = "solitaire.profile";
export const SAVE_VERSION = 2;

export const HINT_LEVELS = ["off", "nudge", "full"] as const;
export type HintLevel = (typeof HINT_LEVELS)[number];

export const DEAL_SOURCES = ["random", "winnable"] as const;
export type DealSource = (typeof DEAL_SOURCES)[number];

export interface SaveSettings {
  readonly sound: boolean;
  readonly music: boolean;
  readonly haptics: boolean;
  readonly leftHanded: boolean;
  readonly largeIndex: boolean;
  readonly highContrast: boolean;
  readonly reducedMotion: boolean;
  readonly autoMove: boolean;
  readonly autoComplete: boolean;
  readonly showTimer: boolean;
  readonly showScore: boolean;
  readonly hintLevel: HintLevel;
  readonly tableTheme: string;
  readonly cardBack: string;
  readonly cardFace: string;
  readonly klondikeDraw: 1 | 3;
  readonly spiderSuits: 1 | 2 | 4;
  readonly dealSource: DealSource;
  readonly lastVariant: VariantId;
}

export interface SavedGame {
  readonly key: string;
  readonly seed: number;
  readonly moves: string;
  readonly seconds: number;
  readonly hints: number;
  readonly undos: number;
  readonly dailyDate: string | null;
}

export type SavedGames = Readonly<Record<VariantId, SavedGame | null>>;

export interface SolitaireSave {
  readonly settings: SaveSettings;
  readonly stats: StatsMap;
  readonly stars: DealStars;
  readonly daily: { readonly streak: StreakState; readonly results: DailyResults };
  readonly games: SavedGames;
  readonly celebratedStars: number;
  readonly onboardingDone: boolean;
}
