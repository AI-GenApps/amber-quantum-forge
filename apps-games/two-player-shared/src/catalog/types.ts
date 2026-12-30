import type { Choice } from "@repo/duo-protocol/party";
import type { GameModule } from "./module";

export const ARCHETYPES = [
  { id: "GT", label: "Grid" },
  { id: "CD", label: "Cards & dice" },
  { id: "RP", label: "Physics" },
  { id: "RT", label: "Reaction" },
  { id: "AS", label: "Aim" },
  { id: "OT", label: "Other" },
] as const;

export type ArchetypeId = (typeof ARCHETYPES)[number]["id"];

/**
 * One row of the catalog. Batches append rows to `entries.ts` and touch nothing else in the shell.
 * Everything the home screen and the pre-game card show is data here; the game itself is loaded
 * on demand through `load`.
 */
interface Details {
  /** Number from plan.md, unique and stable. */
  id: number;
  /** Folder name after the number: the game lives in `games/<id>-<slug>`. */
  slug: string;
  name: string;
  archetype: ArchetypeId;
  /** Touch points the game needs on the device at once (one seat can use up to two). */
  minTouchPoints: number;
  hasBot: boolean;
  batch: number;
  /** One line shown in the catalog list. */
  blurb: string;
  /** The rules in a few short sentences, shown on the pre-game card. */
  rules: string;
  /**
   * Three short "How to play" steps (goal, control, how to win). The pre-game card shows these in
   * place of `rules` when present.
   */
  steps?: readonly [string, string, string];
}
export type CatalogEntry =
  | GameEntry
  | (Details & { roomOnly: true; slug: Choice; maxPlayers: number; hasBot: false; load?: never });
export interface GameEntry extends Details {
  roomOnly?: false;
  /** Loads the game: `() => import("./games/<id>-<slug>")`. The module exports `game: GameModule`. */
  load: () => Promise<{ game: GameModule }>;
}
