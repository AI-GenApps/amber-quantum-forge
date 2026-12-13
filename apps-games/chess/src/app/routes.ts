import type {
  ChapterId,
  PersonaId,
  SplitTimeControl,
  TimeControl,
  TrainingTier,
} from "@web-games/chess-core";
import type { LastGameConfig, PlayerNames, SideChoice, StartMode } from "../save/config-types";

export type { SideChoice };

export const HOWTO_PAGES = ["board", "special", "ending", "notation", "puzzles", "daily"] as const;
export type HowToPage = (typeof HOWTO_PAGES)[number];

export const SETTINGS_SECTIONS = ["appearance", "board", "sound", "profile", "help"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** Pass and Play options a game starts with (Play the Computer ignores them). */
export interface PassRouteOptions {
  readonly names?: PlayerNames | undefined;
  /** Position to start from (handicap or Chess960); standard when absent. */
  readonly startFen?: string | undefined;
  readonly startMode?: StartMode | undefined;
  readonly chess960Id?: number | undefined;
  /** Different control per side; wins over `time` when set. */
  readonly perSideClock?: SplitTimeControl | undefined;
  /** On: board turns after each move. Off: face to face. */
  readonly flipAfterTurn?: boolean | undefined;
}

export type TrainingMode = "classic" | "progressive" | "daily";

export interface TrainingRunRoute {
  readonly mode: TrainingMode;
  readonly tier?: TrainingTier | undefined;
}

export interface GameRoute {
  readonly mode: "ai" | "pass";
  readonly opponent: PersonaId | null;
  readonly side: SideChoice;
  readonly resume: boolean;
  readonly time?: TimeControl | null | undefined;
  readonly faceToFace?: boolean | undefined;
  readonly pass?: PassRouteOptions | undefined;
  /** Started from Quick start: skips setup, replays the last game config. */
  readonly quickStart?: boolean | undefined;
}

export type OnlineRoomRoute =
  | { readonly role: "host"; readonly control: TimeControl | null; readonly rated: boolean }
  | { readonly role: "guest"; readonly code: string };

export type Routes = {
  boot: undefined;
  onboarding: { joinCode?: string | undefined } | undefined;
  designPicker: { joinCode?: string | undefined } | undefined;
  home: undefined;
  /** `prefill` opens the setup with the last game config already chosen (Quick start gear). */
  setup: { mode: "ai" | "pass"; prefill?: LastGameConfig | undefined };
  game: GameRoute;
  chapters: undefined;
  puzzleList: { chapter: ChapterId };
  puzzle: { id: string };
  daily: undefined;
  training: undefined;
  trainingRun: TrainingRunRoute;
  trainingLeaderboard: undefined;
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
