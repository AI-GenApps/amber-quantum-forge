import type { Seat } from "@web-games/two-player-core";
import { sprite } from "../../themes/sprites";

/** Red plays the cross, Blue plays the ring: two shapes as well as two colours. */
const MARK_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };

export interface MarkGlyphProps {
  seat: Seat;
  /** Extra class names, for the pop-in, the win pulse and the "occupied" shake. */
  className?: string;
}

/** One mark, drawn in a 100 by 100 cell box: a rounded cross for Red, a thick ring for Blue. */
export function MarkGlyph({ seat, className = "" }: MarkGlyphProps) {
  const colour = MARK_COLOUR[seat];
  const klass = `ttt-mark ttt-mark--${seat} ${className}`.trim();
  const picture = sprite("33-tic-tac-toe", seat);
  if (picture)
    return (
      <g class={klass}>
        <image href={picture} x={4} y={4} width={92} height={92} pointer-events="none" />
      </g>
    );
  if (seat === "p1") {
    return (
      <g class={klass}>
        <path
          d="M30 30L70 70M70 30L30 70"
          fill="none"
          stroke={colour}
          stroke-width="15"
          stroke-linecap="round"
        />
        <path
          d="M34 34L66 66"
          fill="none"
          stroke="#ffffff"
          stroke-opacity="0.22"
          stroke-width="4"
          stroke-linecap="round"
        />
      </g>
    );
  }
  return (
    <g class={klass}>
      <circle cx="50" cy="50" r="25" fill="none" stroke={colour} stroke-width="14" />
      <circle
        cx="50"
        cy="50"
        r="25"
        fill="none"
        stroke="#ffffff"
        stroke-opacity="0.2"
        stroke-width="3"
      />
    </g>
  );
}
