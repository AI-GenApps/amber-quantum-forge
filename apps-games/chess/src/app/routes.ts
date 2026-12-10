import type { ChapterId, PersonaId } from "@web-games/chess-core";

export const HOWTO_PAGES = ["board", "special", "ending", "notation", "puzzles", "daily"] as const;
export type HowToPage = (typeof HOWTO_PAGES)[number];

export type SideChoice = "white" | "black" | "random";

export interface GameRoute {
  readonly mode: "ai" | "pass";
  readonly opponent: PersonaId | null;
  readonly side: SideChoice;
  readonly resume: boolean;
}

export type Routes = {
  boot: undefined;
  onboarding: undefined;
  home: undefined;
  setup: { mode: "ai" | "pass" };
  game: GameRoute;
  chapters: undefined;
  puzzleList: { chapter: ChapterId };
  puzzle: { id: string };
  daily: undefined;
  dailyPlay: { date: string };
  archive: undefined;
  stats: undefined;
  history: undefined;
  replay: { id: string };
  settings: undefined;
  howto: { page: HowToPage };
  about: undefined;
};
