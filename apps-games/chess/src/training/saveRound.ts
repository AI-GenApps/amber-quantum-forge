import type { ChessStore } from "../save/store";
import type { RoundOutcome } from "./AnalyzePhase";
import { localDateOf, recordClassic, recordDaily, recordProgressive } from "./progress";
import type { Round } from "./rounds";

interface RoundResult {
  readonly round: Round;
  readonly accuracy: number;
  readonly placement: string;
  readonly durationMs: number;
}

const NOTHING: RoundOutcome = {
  newBest: false,
  move: null,
  nextStep: null,
  streak: null,
  counted: false,
};

/** Writes a finished round into the save and reports what changed. */
export const saveRound = (store: ChessStore, result: RoundResult): RoundOutcome => {
  const { round, accuracy } = result;
  let outcome: RoundOutcome = NOTHING;
  if (!round.scored) return outcome;
  store.update((save) => {
    if (round.mode === "classic") {
      const done = recordClassic(save.training, round.position.tier, accuracy);
      outcome = { ...NOTHING, counted: true, newBest: done.newBest };
      return { ...save, training: done.training };
    }
    if (round.mode === "progressive") {
      const done = recordProgressive(save.training, accuracy);
      outcome = { ...NOTHING, counted: true, move: done.move, nextStep: done.step + 1 };
      return { ...save, training: done.training };
    }
    const date = round.date === null ? null : localDateOf(round.date);
    if (date === null) return save;
    const done = recordDaily(save.training, {
      date,
      accuracy,
      durationMs: result.durationMs,
      placement: result.placement,
    });
    outcome = { ...NOTHING, counted: done.scored, streak: done.streak };
    return done.training === save.training ? save : { ...save, training: done.training };
  });
  return outcome;
};
