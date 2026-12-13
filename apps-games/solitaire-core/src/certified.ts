import type { CertifiedEntry } from "./certified-types";
import { decodeMoves } from "./codec";
import { CERTIFIED_FREECELL } from "./content/certified-freecell";
import { CERTIFIED_KLONDIKE_D1, CERTIFIED_KLONDIKE_D3 } from "./content/certified-klondike";
import {
  CERTIFIED_SPIDER_S1,
  CERTIFIED_SPIDER_S2,
  CERTIFIED_SPIDER_S4,
} from "./content/certified-spider";
import { type DealSpec, type GameOptions, type Move, optionsKey } from "./types";

export type { CertifiedEntry } from "./certified-types";

export const CERTIFIED: Readonly<Record<string, readonly CertifiedEntry[]>> = {
  "klondike-d1": CERTIFIED_KLONDIKE_D1,
  "klondike-d3": CERTIFIED_KLONDIKE_D3,
  "spider-s1": CERTIFIED_SPIDER_S1,
  "spider-s2": CERTIFIED_SPIDER_S2,
  "spider-s4": CERTIFIED_SPIDER_S4,
  freecell: CERTIFIED_FREECELL,
};

export interface CertifiedDeal {
  readonly deal: DealSpec;
  readonly encoded: string;
  readonly moves: readonly Move[];
}

export const certifiedEntries = (options: GameOptions): readonly CertifiedEntry[] =>
  CERTIFIED[optionsKey(options)] ?? [];

export const certifiedDeal = (options: GameOptions, index: number): CertifiedDeal | null => {
  const entry = certifiedEntries(options)[index];
  if (entry === undefined) return null;
  const decoded = decodeMoves(entry[1]);
  if (!decoded.ok) return null;
  return { deal: { options, seed: entry[0] }, encoded: entry[1], moves: decoded.moves };
};

export const certifiedSolution = (deal: DealSpec): readonly Move[] | null => {
  const entry = certifiedEntries(deal.options).find((candidate) => candidate[0] === deal.seed);
  if (entry === undefined) return null;
  const decoded = decodeMoves(entry[1]);
  return decoded.ok ? decoded.moves : null;
};
