import type { TableGame } from "@repo/duo-protocol/games";
import type { BotLevel, MatchMode } from "@web-games/two-player-core";

export interface PlayParams {
  slug: string;
  mode: MatchMode;
  level: BotLevel | null;
  /** Match seed; a new one per match. */
  seed: number;
  recover?: boolean;
  options?: Readonly<Record<string, unknown>>;
}

export type Routes = {
  home: undefined;
  multiplayer: { join?: boolean; expired?: boolean };
  party: { invite?: string; snakes?: boolean; table?: TableGame; resume?: boolean };
  online: { slug: string | null } | { invite: string } | { resume: true };
  card: { slug: string; how?: boolean };
  play: PlayParams;
  favourites: undefined;
  score: undefined;
  settings: undefined;
};

/** The screens with a place in the dock. */
export const TAB_NAMES = ["home", "favourites", "score", "settings"] as const;
export type TabName = (typeof TAB_NAMES)[number];
