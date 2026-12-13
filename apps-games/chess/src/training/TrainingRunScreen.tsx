import { compareSquares, parsePlacement, squaresPlacement } from "@web-games/chess-core";
import { Screen } from "@web-games/kit";
import { useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import type { TrainingRunRoute } from "../app/routes";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { AnalyzePhase, type RoundOutcome } from "./AnalyzePhase";
import type { Squares } from "./board-edit";
import { MemorizePhase } from "./MemorizePhase";
import { dailyDone, dateKey, progressiveState } from "./progress";
import { ReconstructPhase } from "./ReconstructPhase";
import { classicRound, dailyRound, progressiveRound, type Round, retryOf } from "./rounds";
import { saveRound } from "./saveRound";
import { trainingSyncFor } from "./syncRuntime";
import { TIER_KEYS } from "./tiers";

type Phase = "memorize" | "reconstruct" | "analyze";

interface Finished {
  readonly submitted: Squares;
  readonly comparison: ReturnType<typeof compareSquares>;
  readonly outcome: RoundOutcome;
}

const targetOf = (round: Round): Squares => parsePlacement(round.position.fen) ?? [];

const roundTitle = (round: Round): string => {
  if (round.mode === "classic") {
    return t("training.round.classic", { tier: t(TIER_KEYS[round.position.tier]) });
  }
  if (round.mode === "progressive") {
    return t("training.round.progressive", { step: (round.step ?? 0) + 1 });
  }
  return t("training.round.daily");
};

export function TrainingRunScreen({ route }: { readonly route: TrainingRunRoute }) {
  const env = useApp();
  const { router, services, timing, announcer } = env;
  const counter = useRef(0);
  const reconstructStart = useRef(0);
  const [round, setRound] = useState<Round>(() => {
    const { training } = services.store.get();
    const today = services.today();
    if (route.mode === "classic") return classicRound(route.tier ?? "easy", counter.current);
    if (route.mode === "progressive") {
      return progressiveRound(progressiveState(training.progressive), counter.current);
    }
    return dailyRound(dateKey(today), dailyDone(training.daily, today) === null);
  });
  const [phase, setPhase] = useState<Phase>("memorize");
  const [finished, setFinished] = useState<Finished | null>(null);
  // A new key remounts the phases, so a retry or a next round starts clean.
  const [attempt, setAttempt] = useState(0);
  const target = targetOf(round);

  const begin = (next: Round): void => {
    setRound(next);
    setFinished(null);
    setPhase("memorize");
    setAttempt((value) => value + 1);
  };
  const toReconstruct = (): void => {
    reconstructStart.current = timing.nowMs();
    announcer.say(t("training.cleared"));
    setPhase("reconstruct");
  };
  const submit = (board: Squares): void => {
    const comparison = compareSquares(target, board);
    const outcome = saveRound(services.store, {
      round,
      accuracy: comparison.accuracy,
      placement: squaresPlacement(board),
      durationMs: timing.nowMs() - reconstructStart.current,
    });
    // A scored Daily goes to the leaderboard now; offline it stays queued and play goes on.
    if (round.mode === "daily" && outcome.counted) void trainingSyncFor(env).flush();
    setFinished({ submitted: board, comparison, outcome });
    setPhase("analyze");
  };
  const next = (): void => {
    counter.current += 1;
    if (round.mode === "classic") {
      begin(classicRound(round.position.tier, counter.current));
      return;
    }
    const { progressive } = services.store.get().training;
    begin(progressiveRound(progressiveState(progressive), counter.current));
  };

  return (
    <Screen name="trainingRun" class="ch-screen ch-train">
      <ScreenHeader title={roundTitle(round)} />
      <div class="ch-train-body" data-run-phase={phase} data-run-mode={round.mode}>
        {phase === "analyze" ? null : (
          <p class="ch-train-step" data-step={phase}>
            {t(phase === "memorize" ? "training.memorize" : "training.reconstruct")}
            {round.scored ? null : (
              <span class="ch-train-badge-note">{t("training.unscored")}</span>
            )}
          </p>
        )}
        {phase === "memorize" ? (
          <MemorizePhase key={attempt} round={round} target={target} onDone={toReconstruct} />
        ) : null}
        {phase === "reconstruct" ? <ReconstructPhase key={attempt} onSubmit={submit} /> : null}
        {phase === "analyze" && finished !== null ? (
          <AnalyzePhase
            round={round}
            submitted={finished.submitted}
            target={target}
            comparison={finished.comparison}
            outcome={finished.outcome}
            onNext={round.mode === "daily" ? null : next}
            onRetry={() => begin(retryOf(round))}
            onHub={() => router.pop()}
            onLeaderboard={
              round.mode === "daily" ? () => router.replace("trainingLeaderboard") : undefined
            }
          />
        ) : null}
      </div>
    </Screen>
  );
}
