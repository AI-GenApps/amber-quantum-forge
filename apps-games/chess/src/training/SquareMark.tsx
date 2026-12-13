// biome-ignore-all lint/a11y/noAriaHiddenOnFocusable: decorative svg marks inside the board cells
import type { SquareStatus } from "@web-games/chess-core";

/** Glyphs drawn in the corner badge: colour is never the only signal. */
const GLYPHS: Readonly<Record<SquareStatus, string>> = {
  correct: "M73 18l6 6 11-12",
  "wrong-piece": "M82 9v11M82 25v1",
  missing: "M74 18h16",
  extra: "M75 11l14 14M89 11L75 25",
};

export function SquareMark({
  status,
  badge = false,
}: {
  readonly status: SquareStatus;
  readonly badge?: boolean;
}) {
  if (!badge) {
    return (
      <g class={`ch-train-mark ch-train-mark--${status}`} data-mark={status} aria-hidden="true">
        <rect class="ch-train-tint" width={100} height={100} />
        <rect class="ch-train-edge" x={4} y={4} width={92} height={92} fill="none" />
      </g>
    );
  }
  return (
    <g class={`ch-train-badge ch-train-badge--${status}`} aria-hidden="true">
      <circle cx={82} cy={18} r={15} />
      <path d={GLYPHS[status]} fill="none" />
    </g>
  );
}
