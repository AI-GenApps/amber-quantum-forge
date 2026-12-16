import type { BullseyeView } from "@web-games/two-player-core/games/18-bullseye-bow";
import { AUTO_RELEASE_STEPS, ENDS } from "@web-games/two-player-core/games/18-bullseye-bow";
import { HUD_H, RACK_Y, VIEW_H, VIEW_W } from "./geometry";

const endLabel = (view: BullseyeView): string =>
  view.sudden ? "Sudden death" : `End ${Math.min(ENDS, Math.max(1, view.end))} of ${ENDS}`;

/** The top band: both totals, the end, and which seat is shooting. */
export function Hud({ view, rivalLabel }: { view: BullseyeView; rivalLabel: string }) {
  const rival = view.you === "p1" ? "p2" : "p1";
  return (
    <g
      data-testid={`hud-${view.you}`}
      data-own={view.totals[view.you]}
      data-rival={view.totals[rival]}
    >
      <rect width={VIEW_W} height={HUD_H} class="bb-hud" />
      <text x="16" y="31" class="bb-total bb-total--own">
        {view.totals[view.you]}
        <tspan class="bb-total__label"> You</tspan>
      </text>
      <text x={VIEW_W / 2} y="30" text-anchor="middle" class="bb-end" data-testid="end-label">
        {endLabel(view)}
      </text>
      <text x={VIEW_W - 16} y="31" text-anchor="end" class="bb-total bb-total--rival">
        <tspan class="bb-total__label">{rivalLabel} </tspan>
        {view.totals[rival]}
      </text>
    </g>
  );
}

/** One small arrow for the rack: shaft, butter tip, teal fletching. */
const RackArrow = ({ x, tone, spent }: { x: number; tone: string; spent: boolean }) => (
  <g
    transform={`translate(${x} ${RACK_Y + 8})`}
    class={spent ? "bb-rack__arrow bb-rack__arrow--spent" : "bb-rack__arrow"}
  >
    <line x1="0" y1="0" x2="0" y2="22" class={`bb-rack__shaft bb-rack__shaft--${tone}`} />
    <polygon points="0,-5 -3,2 3,2" class="bb-rack__tip" />
    <polygon points="0,22 -4,28 0,25 4,28" class="bb-rack__fletch" />
  </g>
);

/** The bottom rack: arrows each seat still has to shoot, a bow for the aiming seat, the arm timer. */
export function Rack({ view, status }: { view: BullseyeView; status: string }) {
  const rival = view.you === "p1" ? "p2" : "p1";
  const held = view.press?.held ?? 0;
  const tired = Math.min(1, held / AUTO_RELEASE_STEPS);
  return (
    <g data-testid={`rack-${view.you}`} data-left={view.arrowsLeft[view.you]}>
      <rect y={RACK_Y - 4} width={VIEW_W} height={VIEW_H - RACK_Y + 4} class="bb-hud" />
      {Array.from({ length: 6 }, (_, i) => (
        <RackArrow
          key={`own-${i}`}
          x={18 + i * 13}
          tone={view.you}
          spent={i >= view.arrowsLeft[view.you]}
        />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <RackArrow
          key={`rival-${i}`}
          x={VIEW_W - 18 - i * 13}
          tone={rival}
          spent={i >= view.arrowsLeft[rival]}
        />
      ))}
      <text
        x={VIEW_W / 2}
        y={RACK_Y + 18}
        text-anchor="middle"
        class="bb-status"
        data-testid={`status-${view.you}`}
      >
        {status}
      </text>
      <rect
        x={VIEW_W / 2 - 60}
        y={RACK_Y + 28}
        width="120"
        height="6"
        rx="3"
        class="bb-arm__track"
      />
      <rect
        x={VIEW_W / 2 - 60}
        y={RACK_Y + 28}
        width={120 * tired}
        height="6"
        rx="3"
        class="bb-arm__fill"
        data-testid="arm"
        data-held={held}
      />
    </g>
  );
}
