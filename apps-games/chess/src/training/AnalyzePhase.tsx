import type { Comparison, ProgressiveMove, SquareStatus } from "@web-games/chess-core";
import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { t } from "../strings";
import type { Squares } from "./board-edit";
import type { Round } from "./rounds";
import { SquareMark } from "./SquareMark";
import { STATUS_KEYS, TrainingBoard } from "./TrainingBoard";
import { UploadStatus } from "./UploadStatus";

/** What saving the round changed, for the lines under the score. */
export interface RoundOutcome {
  readonly newBest: boolean;
  readonly move: ProgressiveMove | null;
  /** Progressive step (1-based) the next round starts at. */
  readonly nextStep: number | null;
  readonly streak: number | null;
  readonly counted: boolean;
}

interface AnalyzePhaseProps {
  readonly round: Round;
  readonly submitted: Squares;
  readonly target: Squares;
  readonly comparison: Comparison;
  readonly outcome: RoundOutcome;
  readonly onNext: (() => void) | null;
  readonly onRetry: () => void;
  readonly onHub: () => void;
  /** Opens the Daily leaderboard; only a scored Daily result offers it. */
  readonly onLeaderboard?: (() => void) | undefined;
}

const LEGEND: readonly SquareStatus[] = ["correct", "wrong-piece", "missing", "extra"];

const countOf = (comparison: Comparison, status: SquareStatus): number =>
  status === "correct"
    ? comparison.correct
    : status === "wrong-piece"
      ? comparison.wrongPiece
      : status === "missing"
        ? comparison.missing
        : comparison.extra;

function Legend({ comparison }: { readonly comparison: Comparison }) {
  return (
    <ul class="ch-train-legend" aria-label={t("training.legend")}>
      {LEGEND.map((status) => (
        <li key={status} class={`ch-train-chip ch-train-chip--${status}`} data-legend={status}>
          <svg viewBox="66 2 32 32" width="22" height="22" aria-hidden="true" focusable="false">
            <SquareMark status={status} badge />
          </svg>
          <span>
            {t("training.legendItem", {
              status: t(STATUS_KEYS[status]),
              count: countOf(comparison, status),
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}

function OutcomeLines({
  round,
  outcome,
}: {
  readonly round: Round;
  readonly outcome: RoundOutcome;
}) {
  const lines: string[] = [];
  if (!round.scored) lines.push(t("training.unscored"));
  if (outcome.newBest) lines.push(t("training.newBest"));
  if (outcome.nextStep !== null) {
    const key =
      outcome.move === "up"
        ? "training.progressUp"
        : outcome.move === "down"
          ? "training.progressDown"
          : "training.progressStay";
    lines.push(t(key, { step: outcome.nextStep }));
  }
  if (round.mode === "daily" && outcome.streak !== null) {
    lines.push(t("training.dailyStreakNow", { count: outcome.streak }));
    lines.push(t("training.dailyQueued"));
  }
  return (
    <ul class="ch-train-notes" data-notes={lines.length}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
      {round.mode === "daily" && outcome.counted ? <UploadStatus date={round.date} /> : null}
    </ul>
  );
}

export function AnalyzePhase(props: AnalyzePhaseProps) {
  const [showTarget, setShowTarget] = useState(false);
  const { comparison } = props;
  const results = new Map(comparison.squares.map((entry) => [entry.square, entry]));
  return (
    <div class="ch-train-phase" data-phase="analyze" data-accuracy={comparison.accuracy}>
      <div class="ch-train-score">
        <span class="ch-train-score-label">{t("training.accuracy")}</span>
        <strong class="ch-train-score-value" data-accuracy-value="true">
          {t("training.accuracyValue", { accuracy: comparison.accuracy })}
        </strong>
      </div>
      {showTarget ? (
        <TrainingBoard
          board={props.target}
          phase="analyze-target"
          label={t("training.boardTarget", { count: comparison.targetPieces })}
        />
      ) : (
        <TrainingBoard
          board={props.submitted}
          phase="analyze"
          results={results}
          label={t("training.boardYoursResult")}
        />
      )}
      <Legend comparison={comparison} />
      <Button
        variant="secondary"
        fullWidth
        onClick={() => setShowTarget((value) => !value)}
        class="ch-train-toggle"
      >
        {t(showTarget ? "training.viewYours" : "training.viewTarget")}
      </Button>
      <OutcomeLines round={props.round} outcome={props.outcome} />
      <div class="ch-train-actions">
        {props.onNext === null ? null : (
          <Button variant="primary" size="large" fullWidth onClick={props.onNext}>
            {t("training.next")}
          </Button>
        )}
        {props.onLeaderboard === undefined ? null : (
          <Button variant="secondary" fullWidth onClick={props.onLeaderboard}>
            {t("leaderboard.open")}
          </Button>
        )}
        <div class="ch-train-actions-pair">
          <Button
            variant={props.onNext === null ? "primary" : "secondary"}
            fullWidth
            onClick={props.onRetry}
          >
            {t("training.retry")}
          </Button>
          <Button variant="secondary" fullWidth onClick={props.onHub}>
            {t("training.toHub")}
          </Button>
        </div>
      </div>
    </div>
  );
}
