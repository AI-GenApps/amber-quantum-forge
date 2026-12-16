import type { BattleInfo, BattlePhase } from "./types";

/** What a battle phase means to a portal's gameplay events, with repeats and out-of-order calls dropped. */
export interface Transitions {
  started(info: BattleInfo): void;
  paused(info: BattleInfo): void;
  resumed(info: BattleInfo): void;
  completed(info: BattleInfo): void;
  failed(info: BattleInfo): void;
  /** Gameplay ended without a result: the player left the battle screen. */
  abandoned(info: BattleInfo): void;
}

export const createTransitions = (sink: Partial<Transitions>) => {
  let last: BattlePhase | null = null;
  let run: unknown = null;
  return (phase: BattlePhase, info: BattleInfo): void => {
    const sameRun = run === info.run;
    const active = last === "playing" || last === "paused";
    if (phase === "playing") {
      if (last === "playing" && sameRun) return;
      if (last === "paused" && sameRun) sink.resumed?.(info);
      else {
        if (active) sink.abandoned?.(info);
        sink.started?.(info);
      }
    } else if (phase === "paused") {
      if (last !== "playing" || !sameRun) return;
      sink.paused?.(info);
    } else if (phase === "won" || phase === "lost") {
      if (!active || !sameRun) return;
      if (phase === "won") sink.completed?.(info);
      else sink.failed?.(info);
    } else if (active) sink.abandoned?.(info);
    last = phase === "left" ? null : phase;
    run = info.run;
  };
};
