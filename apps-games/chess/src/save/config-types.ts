import type { PersonaId, TimeSetting } from "@web-games/chess-core";

export type SideChoice = "white" | "black" | "random";
export type StartMode = "standard" | "handicap" | "chess960";

export const START_MODES: readonly StartMode[] = ["standard", "handicap", "chess960"];
export const SIDE_CHOICES: readonly SideChoice[] = ["white", "black", "random"];

/** Names of the two players of a Pass and Play game, White first. */
export type PlayerNames = readonly [string, string];

export const NAME_MAX = 16;
export const DEFAULT_NAMES: PlayerNames = ["Player 1", "Player 2"];

/** Squares ("a2", "h8") taken off the board, listed per side that loses them. */
export interface HandicapRemoved {
  readonly white: readonly string[];
  readonly black: readonly string[];
}

export interface PassConfig {
  readonly names: PlayerNames;
  /** On: side by side, the board turns. Off: face to face. */
  readonly flipAfterTurn: boolean;
  readonly startMode: StartMode;
  readonly handicap?: HandicapRemoved | undefined;
  readonly chess960Id?: number | "random" | undefined;
}

/** What "Quick start" repeats: the last Play the Computer or Pass and Play setup. */
export interface LastGameConfig {
  readonly mode: "ai" | "pass";
  readonly opponent: PersonaId | null;
  readonly side: SideChoice;
  /** None, one control for both, or one control per side. */
  readonly time: TimeSetting;
  readonly pass?: PassConfig | undefined;
}
