import type { BullseyeView } from "@web-games/two-player-core/games/18-bullseye-bow";
import { AUTO_RELEASE_STEPS } from "@web-games/two-player-core/games/18-bullseye-bow";
import { RACK_Y, VIEW_H, VIEW_W } from "./geometry";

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

/** The bottom rack: arrows each seat still has to shoot, the arm timer above it. */
export function Rack({ view }: { view: BullseyeView }) {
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
      <rect
        x={VIEW_W / 2 - 60}
        y={RACK_Y - 16}
        width="120"
        height="6"
        rx="3"
        class="bb-arm__track"
      />
      <rect
        x={VIEW_W / 2 - 60}
        y={RACK_Y - 16}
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
