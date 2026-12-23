import type { BowView } from "@web-games/two-player-core/games/50-bow-rush";
import { VIEW_W } from "./geometry";

// Narrow enough to sit between the two count pills in the corners.
const BAR_X = 125;
const BAR_W = VIEW_W - 2 * BAR_X;

/** The top band: a race bar to the goal (the seat's fill and a marker for the other side). */
export function Hud({ view }: { view: BowView }) {
  const rival = view.you === "p1" ? "p2" : "p1";
  const own = view.targets[view.you];
  const other = view.targets[rival];
  const share = (n: number): number => Math.min(1, n / Math.max(1, view.goal));
  return (
    <g data-testid={`hud-${view.you}`} data-own={own} data-rival={other} data-goal={view.goal}>
      <rect x={BAR_X} y="8" width={BAR_W} height="10" rx="5" class="br-bar__track" />
      <rect
        x={BAR_X}
        y="8"
        width={Math.max(0, BAR_W * share(own))}
        height="10"
        rx="5"
        class="br-bar__own"
      />
      <polygon
        class="br-bar__rival"
        points={`${BAR_X + BAR_W * share(other)},22 ${BAR_X + BAR_W * share(other) - 6},31 ${BAR_X + BAR_W * share(other) + 6},31`}
      />
    </g>
  );
}
