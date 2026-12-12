import type { ChapterId, PersonaId, TimeControl } from "@web-games/chess-core";

export const HOWTO_PAGES = ["board", "special", "ending", "notation", "puzzles", "daily"] as const;
export type HowToPage = (typeof HOWTO_PAGES)[number];

export const SETTINGS_SECTIONS = ["appearance", "board", "sound", "profile", "help"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export type SideChoice = "white" | "black" | "random";

export interface GameRoute {
  readonly mode: "ai" | "pass";
  readonly opponent: PersonaId | null;
  readonly side: SideChoice;
  readonly resume: boolean;
  readonly time?: TimeControl | null | undefined;
  readonly faceToFace?: boolean | undefined;
}

export type OnlineRoomRoute =
  | { readonly role: "host"; readonly control: TimeControl | null; readonly rated: boolean }
  | { readonly role: "guest"; readonly code: string };

export type Routes = {
  boot: undefined;
  onboarding: { joinCode?: string | undefined } | undefined;
  designPicker: { joinCode?: string | undefined } | undefined;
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
  settingsSection: { section: SettingsSection };
  howto: { page: HowToPage };
  about: undefined;
  online: { joinCode?: string | undefined } | undefined;
  onlineRoom: OnlineRoomRoute;
  onlineGame: { matchId: string };
};
