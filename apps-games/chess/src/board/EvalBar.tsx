import type { EvalDisplay } from "../engine/evaluation";
import { t } from "../strings";

export interface EvalBarProps {
  readonly display: EvalDisplay;
  /** True when Black is at the bottom of the board: White's share then grows from the top. */
  readonly flipped: boolean;
}

/**
 * A thin vertical Black/White bar beside the board. White's share grows from White's side of the
 * board and the label sits at the end of whichever side leads. The numbers are text as well as
 * colour, and the bar is a meter whose value text reads like "White +1.4".
 */
export function EvalBar({ display, flipped }: EvalBarProps) {
  const percent = Math.round(display.percent * 10) / 10;
  const lead = display.percent >= 50 ? "white" : "black";
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native <meter> cannot hold the layered, flippable bar.
    <div
      class="ch-eval"
      role="meter"
      aria-label={t("engine.evalBar.label")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={display.valueText}
      data-eval-bar="true"
      data-kind={display.kind}
      data-lead={lead}
      data-flipped={flipped ? "true" : "false"}
      data-pending={display.pending ? "true" : "false"}
    >
      <div class="ch-eval-white" style={{ height: `${percent}%` }} />
      <span class="ch-eval-label" aria-hidden="true">
        <span class="ch-eval-score" data-eval-score="true">
          {display.label}
        </span>
        {display.depth === null ? null : (
          <span
            class="ch-eval-depth"
            data-eval-depth={display.depth}
            title={t("engine.evalBar.depthTitle", { depth: String(display.depth) })}
          >
            {t("engine.evalBar.depth", { depth: String(display.depth) })}
          </span>
        )}
      </span>
    </div>
  );
}
