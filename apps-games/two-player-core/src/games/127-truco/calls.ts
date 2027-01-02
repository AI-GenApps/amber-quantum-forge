import type { PerSeat } from "../../match/seats";
import type { EnvidoCall } from "./types";

/** The envido calls that may follow a chain. A later call accepts the ones before it. */
export function envidoCalls(chain: readonly EnvidoCall[]): EnvidoCall[] {
  if (chain.includes("falta")) return [];
  if (chain.includes("real")) return ["falta"];
  return chain.length >= 2 ? ["real", "falta"] : ["envido", "real", "falta"];
}

const worth = (chain: readonly EnvidoCall[]) =>
  chain.reduce((sum, call) => sum + (call === "real" ? 3 : 2), 0);

/** What the waiting question pays: to the higher count when accepted, to the asker when refused. */
export function envidoStake(chain: readonly EnvidoCall[], scores: PerSeat<number>, target: number) {
  return {
    yes: chain.at(-1) === "falta" ? target - Math.max(scores.p1, scores.p2) : worth(chain),
    no: chain.length > 1 ? worth(chain.slice(0, -1)) : 1,
  };
}
