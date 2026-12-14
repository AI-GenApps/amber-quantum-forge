import { recordGameEvent } from "@web-games/kit";
import type { Mode } from "./run";

export interface Chain {
  readonly links: number;
  readonly previous: number;
  readonly record: boolean;
}

export const resolveChain = (links: number, saved: number, bestBefore: number): Chain => {
  const previous = Math.max(saved, bestBefore);
  return { links, previous, record: previous >= 2 && links > previous };
};

export const chainBucket = (links: number): string =>
  links >= 5 ? "5+" : links < 2 ? "none" : String(links);

export const trackChain = (mode: Mode, chain: Chain): void => {
  if (chain.links < 2) return;
  recordGameEvent("chain_resolved", { mode, length_bucket: chainBucket(chain.links) });
};
