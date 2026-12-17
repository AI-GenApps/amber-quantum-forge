import type { DartView } from "@web-games/two-player-core/games/23-dart-board";
import {
  AUTO_RELEASE_STEPS,
  DARTS_PER_TURN,
  MAX_ROUNDS,
} from "@web-games/two-player-core/games/23-dart-board";
import { BAND_Y, VIEW_H, VIEW_W } from "./geometry";

/** The line above the board: which round it is and what the turn has scored so far. */
export function Header({ view }: { view: DartView }) {
  const round = view.sudden
    ? "Sudden death"
    : `Round ${Math.min(MAX_ROUNDS, view.round)} of ${MAX_ROUNDS}`;
  return (
    <g data-testid="header">
      <text x="14" y="24" class="db-round" data-testid="round-label">
        {round}
      </text>
      {view.turnDarts.length > 0 && !view.sudden ? (
        <text x={VIEW_W - 14} y="24" text-anchor="end" class="db-turn" data-testid="turn-total">
          {view.turnDarts.some((dart) => dart.bust) ? "Turn lost" : `Turn ${view.turnScore}`}
        </text>
      ) : null}
    </g>
  );
}

/** The bottom band: your remaining score large, the rival's small above its corner, three dart pips and the status. */
export function Band({
  view,
  status,
  rivalLabel,
}: {
  view: DartView;
  status: string;
  rivalLabel: string;
}) {
  const rival = view.you === "p1" ? "p2" : "p1";
  const held = view.press?.held ?? 0;
  const tired = Math.min(1, held / AUTO_RELEASE_STEPS);
  const thrown = view.turnDarts.length;
  return (
    <g data-testid={`band-${view.you}`}>
      <rect y={BAND_Y} width={VIEW_W} height={VIEW_H - BAND_Y} class="db-band" />
      <text x="14" y={BAND_Y + 18} class="db-label">
        You
      </text>
      <text
        x="14"
        y={BAND_Y + 52}
        class="db-remaining db-remaining--own"
        data-testid={`remaining-${view.you}`}
        data-value={view.remaining[view.you]}
      >
        {view.remaining[view.you]}
      </text>
      <text x={VIEW_W - 14} y={BAND_Y + 18} text-anchor="end" class="db-label">
        {rivalLabel}
      </text>
      <text
        x={VIEW_W - 14}
        y={BAND_Y + 46}
        text-anchor="end"
        class="db-remaining db-remaining--rival"
        data-testid={`remaining-${rival}`}
        data-value={view.remaining[rival]}
      >
        {view.remaining[rival]}
      </text>
      <text
        x={VIEW_W / 2}
        y={BAND_Y + 20}
        text-anchor="middle"
        class="db-status"
        data-testid={`status-${view.you}`}
      >
        {status}
      </text>
      <g data-testid="pips" data-thrown={thrown} data-thrower={view.thrower}>
        {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
          <circle
            key={i}
            cx={VIEW_W / 2 - 22 + i * 22}
            cy={BAND_Y + 38}
            r="7"
            class={`db-pip db-pip--${view.thrower}${i < thrown ? " db-pip--spent" : ""}`}
          />
        ))}
      </g>
      <rect
        x={VIEW_W / 2 - 50}
        y={BAND_Y + 50}
        width="100"
        height="5"
        rx="2.5"
        class="db-arm__track"
      />
      <rect
        x={VIEW_W / 2 - 50}
        y={BAND_Y + 50}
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
