import { type GameResultToken, isGameOver, WHITE } from "@web-games/chess-core";
import type { GameView } from "../game/view-types";
import { t } from "../strings";
import type { EngineSnapshot } from "./engineClient";
import { formatScore, type Score, winPercent } from "./score";

export type EvalKind = "live" | "waiting" | "result" | "unavailable";

/** What the bar shows: White's win chance in percent, the label and the accessible text. */
export interface EvalDisplay {
  readonly kind: EvalKind;
  readonly percent: number;
  readonly label: string;
  readonly valueText: string;
  readonly depth: number | null;
  /** The numbers belong to the previous position until the engine reports on the new one. */
  readonly pending: boolean;
}

const EVEN: Pick<EvalDisplay, "percent" | "depth" | "pending"> = {
  percent: 50,
  depth: null,
  pending: false,
};

/** The final result of a finished or terminal position, or null while the game goes on. */
export const resultOf = (view: GameView): GameResultToken | null => {
  if (view.finished !== null) return view.finished.token;
  if (!isGameOver(view.status)) return null;
  if (view.status.kind === "checkmate") return view.status.winner === WHITE ? "1-0" : "0-1";
  return "1/2-1/2";
};

export const resultDisplay = (token: GameResultToken): EvalDisplay => {
  if (token === "1-0") {
    return {
      ...EVEN,
      kind: "result",
      percent: 100,
      label: t("engine.evalBar.resultWhite"),
      valueText: t("engine.evalBar.overWhite"),
    };
  }
  if (token === "0-1") {
    return {
      ...EVEN,
      kind: "result",
      percent: 0,
      label: t("engine.evalBar.resultBlack"),
      valueText: t("engine.evalBar.overBlack"),
    };
  }
  return {
    ...EVEN,
    kind: "result",
    label: t("engine.evalBar.resultDraw"),
    valueText: t("engine.evalBar.overDraw"),
  };
};

/** "White +1.4", "Black +0.8", "White mates in 3" or "Even position". */
export const scoreText = (score: Score): string => {
  if (score.kind === "mate") {
    const moves = String(Math.abs(score.value));
    if (score.value > 0) return t("engine.evalBar.mateWhite", { moves });
    if (score.value < 0) return t("engine.evalBar.mateBlack", { moves });
    return t("engine.evalBar.even");
  }
  const label = formatScore(score);
  if (score.value === 0 || label === "0.0") return t("engine.evalBar.even");
  return score.value > 0
    ? t("engine.evalBar.white", { score: label })
    : t("engine.evalBar.black", { score: label.replace("-", "+") });
};

export const liveDisplay = (snapshot: EngineSnapshot): EvalDisplay => {
  if (snapshot.status === "unavailable") {
    return {
      ...EVEN,
      kind: "unavailable",
      label: t("engine.evalBar.unavailable"),
      valueText: t("engine.evalBar.unavailable"),
    };
  }
  const { score } = snapshot;
  if (score === null) {
    return {
      ...EVEN,
      kind: "waiting",
      label: t("engine.evalBar.waiting"),
      valueText: t("engine.evalBar.thinking"),
      pending: true,
    };
  }
  return {
    kind: "live",
    percent: winPercent(score),
    label: formatScore(score),
    valueText: scoreText(score),
    depth: snapshot.depth > 0 ? snapshot.depth : null,
    pending: snapshot.pending,
  };
};
