import type { PuttView } from "@web-games/two-player-core/games/8-putt-shot";
import { HUD_H, VIEW_W } from "./frame";
import { timeShare } from "./limits";
import { text } from "./messages";
import type { PuttSkin } from "./skin";

const SEAT_VAR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;
type Seat = "p1" | "p2";
const otherOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

interface PanelProps {
  readonly view: PuttView;
  readonly seat: Seat;
  readonly label: string;
  readonly x: number;
  readonly max: number;
  readonly own: boolean;
}

/** One seat's corner: its colour dot, its name, the tries it has left as dots, and its score. */
function Panel({ view, seat, label, x, max, own }: PanelProps) {
  const used = view.used[seat];
  const holed = view.holed[seat];
  const moving = view.stage === "aim" && view.turn === seat;
  return (
    <g
      data-testid={`panel-${seat}`}
      data-own={own ? "true" : "false"}
      data-score={view.score[seat]}
      data-used={used}
      data-holed={holed ? "true" : "false"}
      data-moving={moving ? "true" : "false"}
    >
      <circle cx={x + 9} cy="16" r="5.5" fill={SEAT_VAR[seat]} />
      <text x={x + 20} y="20" class={`pt-label${own ? " pt-label--own" : ""}`}>
        {label}
      </text>
      {Array.from({ length: max }, (_, i) => (
        <circle
          key={i}
          cx={x + 9 + i * 13}
          cy="38"
          r="4.4"
          class={i < used ? "pt-try pt-try--spent" : "pt-try"}
          fill={i < used ? "none" : SEAT_VAR[seat]}
          stroke={SEAT_VAR[seat]}
          data-testid={`try-${seat}-${i}`}
        />
      ))}
      {holed ? (
        <path
          d={`M ${x + 9 + max * 13} 38 l 4 4 l 8 -9`}
          class="pt-check"
          data-testid={`holed-${seat}`}
        />
      ) : null}
      <text x={x + 124} y="42" text-anchor="end" class={`pt-score${own ? " pt-score--own" : ""}`}>
        {view.score[seat]}
      </text>
      {moving ? (
        <rect x={x} y={HUD_H - 6} width="126" height="3" rx="1.5" fill={SEAT_VAR[seat]} />
      ) : null}
    </g>
  );
}

/** The top band: the hole, both seats' tries and scores, and the aim timer of the seat to move. */
export function Hud({
  view,
  skin,
  labels,
}: {
  view: PuttView;
  skin: PuttSkin;
  labels: { readonly own: string; readonly rival: string };
}) {
  const rival = otherOf(view.you);
  const share = view.stage === "aim" ? timeShare(view.timeLeft, view.stageAge) : 0;
  return (
    <g data-testid={`hud-${view.you}`} data-hole={view.holeNo}>
      <rect width={VIEW_W} height={HUD_H} class="pt-hud" />
      <text x="14" y="20" class="pt-label" data-testid="hole-label">
        {view.suddenDeath ? text.sudden : text.hole}
      </text>
      <text x="14" y="43" class="pt-hole">
        {view.suddenDeath ? view.holeNo : `${view.holeNo}/${view.holeCount}`}
      </text>
      <Panel
        view={view}
        seat={view.you}
        label={labels.own}
        x={104}
        max={skin.config.maxTries}
        own
      />
      <Panel
        view={view}
        seat={rival}
        label={labels.rival}
        x={252}
        max={skin.config.maxTries}
        own={false}
      />
      <rect
        x="0"
        y={HUD_H - 2}
        width={VIEW_W * share}
        height="2"
        fill={SEAT_VAR[view.turn]}
        data-testid="timer"
        data-share={share.toFixed(3)}
      />
    </g>
  );
}
