import type { Choice } from "@repo/duo-protocol/party";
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
  party: {
    roomId?: string;
    memberId?: string;
    invite?: string;
    scanned?: boolean;
    snakes?: boolean;
    game?: Choice;
    resume?: boolean;
  };
  online: { slug: string | null } | { invite: string; scanned?: boolean } | { resume: true };
  card: { slug: string; how?: boolean };
  play: PlayParams;
  favourites: undefined;
  score: undefined;
  settings: undefined;
  preference: { page: "appearance" | "language" | "performance" | "profile" | "help" };
};

/** The screens with a place in the dock. */
export const TAB_NAMES = ["home", "favourites", "score", "settings"] as const;
export type TabName = (typeof TAB_NAMES)[number];
