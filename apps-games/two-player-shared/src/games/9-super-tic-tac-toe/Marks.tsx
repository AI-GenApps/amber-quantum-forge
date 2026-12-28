import type { Seat } from "@web-games/two-player-core";
import { sprite } from "../../themes/sprites";

/** Red plays the rounded cross, Blue plays the thick ring: two shapes as well as two colours. */
export const MARK_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };

export interface MarkProps {
  seat: Seat;
  cx: number;
  cy: number;
  /** Side of the box the mark fills. */
  size: number;
  class?: string;
  opacity?: number;
}

/** One mark centred on (cx, cy): a cross for Red, a ring for Blue. Drawn in code, no assets. */
export function Mark({ seat, cx, cy, size, class: klass = "", opacity = 1 }: MarkProps) {
  const href = sprite("9-super-tic-tac-toe", seat);
  if (href)
    return (
      <g class={`sttt-mark sttt-mark--${seat} ${klass}`.trim()} opacity={opacity}>
        <image href={href} x={cx - size / 2} y={cy - size / 2} width={size} height={size} />
      </g>
    );
  const colour = MARK_COLOUR[seat];
  const arm = size * 0.27;
  const weight = Math.max(2, size * 0.15);
  if (seat === "p1") {
    return (
      <g class={`sttt-mark sttt-mark--p1 ${klass}`.trim()} opacity={opacity}>
        <path
          d={`M${cx - arm} ${cy - arm}L${cx + arm} ${cy + arm}M${cx + arm} ${cy - arm}L${cx - arm} ${cy + arm}`}
          fill="none"
          stroke={colour}
          stroke-width={weight}
          stroke-linecap="round"
        />
        <path
          d={`M${cx - arm * 0.55} ${cy - arm * 0.55}L${cx + arm * 0.2} ${cy + arm * 0.2}`}
          fill="none"
          stroke="#ffffff"
          stroke-opacity="0.25"
          stroke-width={weight * 0.28}
          stroke-linecap="round"
        />
      </g>
    );
  }
  return (
    <g class={`sttt-mark sttt-mark--p2 ${klass}`.trim()} opacity={opacity}>
      <circle cx={cx} cy={cy} r={size * 0.27} fill="none" stroke={colour} stroke-width={weight} />
      <circle
        cx={cx}
        cy={cy}
        r={size * 0.27}
        fill="none"
        stroke="#ffffff"
        stroke-opacity="0.2"
        stroke-width={weight * 0.22}
      />
    </g>
  );
}
