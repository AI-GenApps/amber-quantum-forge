import type { Point, Seat } from "@web-games/two-player-core";
import type { SuperLayout } from "./layout";
import { Mark } from "./Marks";
import { text } from "./messages";

export interface CalloutProps {
  layout: SuperLayout;
  seat: Seat;
  /** The finger, in the seat frame. */
  point: Point;
  label: string;
  /** False when lifting here would do nothing: the ghost fades and the label says so. */
  legal: boolean;
  testId: string;
}

const WIDTH = 168;
const HEIGHT = 44;
const LIFT = 62;

/**
 * The raised ghost: a bubble above the finger tip with the mark that would land, and one line naming
 * the cell, so the finger never hides what it is about to play.
 */
export function Callout({ layout, seat, point, label, legal, testId }: CalloutProps) {
  const x = Math.min(Math.max(point.x - WIDTH / 2, 4), layout.width - WIDTH - 4);
  const y = Math.max(point.y - LIFT - HEIGHT / 2, 2);
  return (
    <svg
      class={`sttt-callout${legal ? "" : " sttt-callout--blocked"}`}
      data-testid={testId}
      data-legal={legal ? "true" : "false"}
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ left: `${x}px`, top: `${y}px` }}
      aria-hidden="true"
    >
      <rect
        class="sttt-callout__bubble"
        x="1"
        y="1"
        width={WIDTH - 2}
        height={HEIGHT - 2}
        rx="14"
      />
      <Mark seat={seat} cx={24} cy={HEIGHT / 2} size={36} opacity={legal ? 1 : 0.35} />
      <text class="sttt-callout__text" x="46" y={HEIGHT / 2} dy="0.35em">
        {legal ? label : text.notHere}
      </text>
    </svg>
  );
}
