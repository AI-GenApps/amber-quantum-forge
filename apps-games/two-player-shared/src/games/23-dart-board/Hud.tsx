import type { DartView } from "@web-games/two-player-core/games/23-dart-board";
import { AUTO_RELEASE_STEPS, DARTS_PER_TURN } from "@web-games/two-player-core/games/23-dart-board";
import { BAND_Y, VIEW_H, VIEW_W } from "./geometry";

/** The bottom band: three dart pips and the arm timer. */
export function Band({ view }: { view: DartView }) {
  const held = view.press?.held ?? 0;
  const tired = Math.min(1, held / AUTO_RELEASE_STEPS);
  const thrown = view.turnDarts.length;
  return (
    <g data-testid={`band-${view.you}`}>
      <rect y={BAND_Y} width={VIEW_W} height={VIEW_H - BAND_Y} class="db-band" />
      <g data-testid="pips" data-thrown={thrown} data-thrower={view.thrower}>
        {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
          <circle
            key={i}
            cx={VIEW_W / 2 - 22 + i * 22}
            cy={BAND_Y + 14}
            r="7"
            class={`db-pip db-pip--${view.thrower}${i < thrown ? " db-pip--spent" : ""}`}
          />
        ))}
      </g>
      <rect
        x={VIEW_W / 2 - 50}
        y={BAND_Y + 26}
        width="100"
        height="5"
        rx="2.5"
        class="db-arm__track"
      />
      <rect
        x={VIEW_W / 2 - 50}
        y={BAND_Y + 26}
        width={100 * tired}
        height="5"
        rx="2.5"
        class="db-arm__fill"
        data-testid="arm"
        data-held={held}
      />
    </g>
  );
}
