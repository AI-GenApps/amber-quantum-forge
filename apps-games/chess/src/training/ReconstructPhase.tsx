import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { t } from "../strings";
import { applyTool, countPlaced, emptyBoard, type Squares, type Tool } from "./board-edit";
import { Palette } from "./Palette";
import { TrainingBoard } from "./TrainingBoard";

interface ReconstructPhaseProps {
  readonly onSubmit: (board: Squares) => void;
}

export function ReconstructPhase({ onSubmit }: ReconstructPhaseProps) {
  const [board, setBoard] = useState<Squares>(emptyBoard);
  const [tool, setTool] = useState<Tool | null>(null);
  const placed = countPlaced(board);
  const onSquare = (square: number): void => {
    if (tool !== null) setBoard((current) => applyTool(current, square, tool));
  };
  return (
    <div class="ch-train-phase" data-phase="reconstruct" data-placed={placed}>
      <p class="ch-train-hint">{t("training.reconstructHint")}</p>
      <TrainingBoard
        board={board}
        phase="reconstruct"
        onSquare={onSquare}
        label={t("training.boardYours", { count: placed })}
      />
      <Palette
        tool={tool}
        canClear={placed > 0}
        onTool={setTool}
        onClear={() => setBoard(emptyBoard())}
      />
      <Button
        variant="primary"
        size="large"
        fullWidth
        disabled={placed === 0}
        onClick={() => onSubmit(board)}
      >
        <span>{t("training.submit")}</span>
        <span class="ch-train-count">{t("training.placed", { count: placed })}</span>
      </Button>
    </div>
  );
}
