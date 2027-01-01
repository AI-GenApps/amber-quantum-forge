import type { Choice } from "@repo/duo-protocol/party";
import { messages } from "../i18n";
import type { GameModule } from "./module";

export const ARCHETYPES = [
  { id: "GT" },
  { id: "CD" },
  { id: "RP" },
  { id: "RT" },
  { id: "AS" },
  { id: "OT" },
] as const;

/** What players read for each archetype. */
export const kindText = messages("catalog/types", {
  GT: "Grid",
  CD: "Cards & dice",
  RP: "Physics",
  RT: "Reaction",
  AS: "Aim",
  OT: "Other",
});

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
  /** The name players see: English here, replaced in place by `names.<language>.ts`. */
  name: string;
  /** The English name while another language is shown, so search finds both. */
  english?: string;
  archetype: ArchetypeId;
  /** Touch points the game needs on the device at once (one seat can use up to two). */
  minTouchPoints: number;
  hasBot: boolean;
  batch: number;
  /** Only for games outside the catalog, such as the sandbox; the rest are in `blurbs.ts`. */
  blurb?: string;
  /** Only for games outside the catalog; the rest are in `rules.ts` and `instructions.ts`. */
  rules?: string;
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
