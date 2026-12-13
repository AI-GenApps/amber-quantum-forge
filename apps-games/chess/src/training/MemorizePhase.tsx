import { Button, ProgressBar } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { t } from "../strings";
import type { Squares } from "./board-edit";
import { type Round, studyMs } from "./rounds";
import { TrainingBoard } from "./TrainingBoard";
import { useCountdown } from "./useCountdown";

/** How long the pieces fade before the board is empty for the rebuild. */
const CLEAR_MS = 380;

interface MemorizePhaseProps {
  readonly round: Round;
  readonly target: Squares;
  readonly onDone: () => void;
}

export function MemorizePhase({ round, target, onDone }: MemorizePhaseProps) {
  const { timing } = useApp();
  const [clearing, setClearing] = useState(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const finish = (): void => {
    if (clearing) return;
    setClearing(true);
    void timing.wait(CLEAR_MS).then(() => {
      if (alive.current) onDone();
    });
  };
  const total = studyMs(round);
  const left = useCountdown(total, !clearing, finish);
  const seconds = Math.ceil(left / 1000);
  return (
    <div class="ch-train-phase" data-phase="memorize" data-clearing={clearing ? "true" : "false"}>
      <p class="ch-train-hint">{t("training.memorizeHint", { count: round.position.pieces })}</p>
      <TrainingBoard
        board={target}
        phase="memorize"
        fading={clearing}
        label={t("training.boardTarget", { count: round.position.pieces })}
      />
      <div class="ch-train-timer" role="timer" data-seconds={seconds}>
        <span class="ch-train-timer-value">{t("training.seconds", { seconds })}</span>
        <ProgressBar value={left} max={total} label={t("training.timeLeft")} />
      </div>
      <Button variant="primary" size="large" fullWidth disabled={clearing} onClick={finish}>
        {t("training.ready")}
      </Button>
    </div>
  );
}
