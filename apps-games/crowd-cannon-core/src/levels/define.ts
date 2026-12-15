import type { BarrierDef, GateDef, Level } from "../types";
import { type PlanRow, plan } from "./build";

/** Enemy budget of level L in hits (`content-plan.md`). */
export const budgetOf = (level: number): number => 6 + 3 * level + Math.floor((level * level) / 40);

/** Tower hits of level L (`content-plan.md`), x1.5 on boss levels. */
export const towerHitsOf = (level: number): number => {
  const hits = 12 + 5 * (level - 1) + Math.floor((level * level) / 30);
  return level % 15 === 0 ? Math.round(hits * 1.5) : hits;
};

/** Par time of level L in ticks (before the Chronometer). */
/**
 * The formulas of `content-plan.md` assume a slower stream than the simulation produces, so the
 * campaign applies these two percentages on top (see decisions-log D18): every level lasts about
 * as long as its par time suggests.
 */
const TOWER_SCALE_PCT = 300;
const BUDGET_SCALE_PCT = 200;

/** A shielded tower halves every glim hit, so its hit count is cut to 60 % of the formula. */
export const SHIELD_PCT = 60;

export const parOf = (level: number): number => 3600 + 60 * level;

export interface Spec {
  readonly gates: readonly GateDef[];
  readonly rows: readonly PlanRow[];
  readonly barriers?: readonly BarrierDef[];
  /** Tower HP percentages that trigger phase waves. */
  readonly phases?: readonly number[];
  readonly shield?: boolean;
  /** Tower hits added to (or removed from) the formula. */
  readonly hits?: number;
  /** Enemy budget in percent of the formula (default 100). */
  readonly pct?: number;
  /** Levels from 10 on have the Lantern Swap unless a spec says otherwise. */
  readonly tint?: boolean;
}

/** Builds the level of campaign id `id` (1..60) from its hand-written spec. */
export const define = (id: number, spec: Spec): Level => {
  const budget = Math.round((budgetOf(id) * (spec.pct ?? 100) * BUDGET_SCALE_PCT) / 10_000);
  return {
    id,
    world: (Math.floor((id - 1) / 15) + 1) as 1 | 2 | 3 | 4,
    boss: id % 15 === 0,
    tint: spec.tint ?? id >= 10,
    shield: spec.shield ?? false,
    towerHits:
      Math.round((towerHitsOf(id) * TOWER_SCALE_PCT * (spec.shield ? SHIELD_PCT : 100)) / 10_000) +
      (spec.hits ?? 0),
    par: parOf(id),
    gates: spec.gates,
    barriers: spec.barriers ?? [],
    waves: plan(budget, spec.rows),
    phases: spec.phases ?? [],
  };
};
