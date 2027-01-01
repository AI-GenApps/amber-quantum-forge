import type { Seat } from "@web-games/two-player-core";
import type { BowlView, FrameCard } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { AIM_STEPS } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { HEADER_H, STRIP_Y, VIEW_H, VIEW_W } from "./geometry";
import { rollMarks } from "./marks";
import { frameLabel, resultText } from "./status";

const BOX_W = 60;
const BOX_X = 66;
const ROW_H = 24;

/** One seat's row of the scoreboard: the four frames with their marks and running totals. */
function Row({
  view,
  who,
  y,
  label,
  rolling,
}: {
  view: BowlView;
  who: Seat;
  y: number;
  label: string;
  rolling: number;
}) {
  const cards: readonly FrameCard[] = view.cards[who];
  return (
    <g data-testid={`row-${who}`} data-total={view.totals[who]}>
      <circle cx="12" cy={y + ROW_H / 2} r="5" class={`bw-dot bw-dot--${who}`} />
      {/* A longer name would run into the frames, so the coloured dot stands for it. */}
      {label.length > 5 ? null : (
        <text x="22" y={y + 16} class="bw-row__label">
          {label}
        </text>
      )}
      {cards.map((card, index) => {
        const x = BOX_X + index * (BOX_W + 3);
        const live = rolling === index;
        return (
          <g
            key={index}
            data-testid={`frame-${who}-${index}`}
            data-mark={card.mark}
            class={live ? "bw-frame bw-frame--live" : "bw-frame"}
          >
            <rect x={x} y={y} width={BOX_W} height={ROW_H} rx="4" class="bw-frame__box" />
            <text x={x + 4} y={y + 13} class="bw-frame__marks">
              {rollMarks(card.rolls).join(" ")}
            </text>
            <text
              x={x + BOX_W - 4}
              y={y + 22}
              text-anchor="end"
              class="bw-frame__total"
              data-total={card.total ?? ""}
            >
              {card.total ?? ""}
            </text>
          </g>
        );
      })}
      <text
        x={VIEW_W - 8}
        y={y + 18}
        text-anchor="end"
        class={`bw-grand bw-grand--${who}`}
        data-testid={`total-${who}`}
      >
        {view.totals[who]}
      </text>
    </g>
  );
}

/** Which frame (0 to 3) the seat is rolling now, or -1 when it is not its turn. */
const liveFrame = (view: BowlView, who: Seat): number =>
  view.turnSeat === who && view.winner === null && view.attempt === 0 ? view.frame - 1 : -1;

/** The scoreboard strip under the lane: this seat's four frames over the other side's, with both totals. */
export function Strip({
  view,
  ownLabel,
  rivalLabel,
}: {
  view: BowlView;
  ownLabel: string;
  rivalLabel: string;
}) {
  const rival = view.you === "p1" ? "p2" : "p1";
  return (
    <g data-testid={`strip-${view.you}`}>
      <rect y={STRIP_Y - 2} width={VIEW_W} height={VIEW_H - STRIP_Y + 2} class="bw-strip" />
      <Row
        view={view}
        who={view.you}
        y={STRIP_Y + 1}
        label={ownLabel}
        rolling={liveFrame(view, view.you)}
      />
      <Row
        view={view}
        who={rival}
        y={STRIP_Y + 1 + ROW_H + 3}
        label={rivalLabel}
        rolling={liveFrame(view, rival)}
      />
    </g>
  );
}

/** The header: the frame and roll on the left, the status line on the right, the roll clock under both. */
export function Header({
  view,
  status,
  compact,
}: {
  view: BowlView;
  status: string;
  compact: boolean;
}) {
  const left = view.yourTurn ? Math.max(0, 1 - view.aimAge / AIM_STEPS) : 0;
  return (
    <g data-testid="header">
      <rect width={VIEW_W} height={HEADER_H} class="bw-head" />
      <text x="10" y="20" class="bw-frame-label" data-testid="frame-label">
        {frameLabel(view, compact)}
      </text>
      <text
        x={VIEW_W - 10}
        y="20"
        text-anchor="end"
        class="bw-status"
        data-testid={`status-${view.you}`}
      >
        {status}
      </text>
      <rect
        y={HEADER_H - 3}
        width={VIEW_W * left}
        height="3"
        class="bw-clock"
        data-testid="clock"
        data-left={left.toFixed(2)}
      />
    </g>
  );
}

/** The left panel: the two totals, and what the last roll was. */
export function Totals({
  view,
  ownLabel,
  rivalLabel,
}: {
  view: BowlView;
  ownLabel: string;
  rivalLabel: string;
}) {
  const rival = view.you === "p1" ? "p2" : "p1";
  const last = view.stage === "beat" && view.last ? view.last : null;
  return (
    <g data-testid="totals">
      <text x="14" y="62" class="bw-label">
        {ownLabel}
      </text>
      <text x="14" y="104" class={`bw-total bw-total--${view.you}`}>
        {view.totals[view.you]}
      </text>
      <text x="14" y="140" class="bw-label">
        {rivalLabel}
      </text>
      <text x="14" y="168" class="bw-total bw-total--small">
        {view.totals[rival]}
      </text>
      {last ? (
        <text
          x="14"
          y="226"
          class={`bw-result bw-result--${last.seat}${last.strike ? " bw-result--strike" : ""}`}
          data-testid="result"
        >
          {resultText(last)}
        </text>
      ) : null}
    </g>
  );
}
