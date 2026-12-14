export const ARCHETYPES = [
  { id: "GT", label: "Grid" },
  { id: "CD", label: "Cards & dice" },
  { id: "RP", label: "Physics" },
  { id: "RT", label: "Reaction" },
  { id: "AS", label: "Aim" },
  { id: "OT", label: "Other" },
] as const;

export type ArchetypeId = (typeof ARCHETYPES)[number]["id"];

export interface GameEntry {
  /** Number from plan.md, unique and stable. */
  id: number;
  slug: string;
  name: string;
  archetype: ArchetypeId;
  /** Touch points the game needs on the device at once (one seat can use up to two). */
  minTouchPoints: number;
  hasBot: boolean;
  batch: number;
  /** One line shown on the pre-game card. */
  blurb: string;
}
