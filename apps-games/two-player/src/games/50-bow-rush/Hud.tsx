import type { BowView } from "@web-games/two-player-core/games/50-bow-rush";
import { HUD_H, VIEW_W } from "./geometry";

const BAR_X = 20;
const BAR_W = VIEW_W - 2 * BAR_X;

/** The top band: a race bar to the goal (your fill, a marker for the rival) and both counts. */
export function Hud({ view, rivalLabel }: { view: BowView; rivalLabel: string }) {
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
      <text x={BAR_X} y={HUD_H - 6} class="br-hud__own" data-testid={`count-${view.you}`}>
        {own}
        <tspan class="br-hud__goal"> / {view.goal}</tspan>
      </text>
      <text x={VIEW_W - BAR_X} y={HUD_H - 8} text-anchor="end" class="br-hud__rival">
        {rivalLabel} {other}
      </text>
    </g>
  );
}
