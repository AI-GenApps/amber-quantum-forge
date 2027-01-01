import type { GestureSink } from "@web-games/two-player-core";
import {
  pointsOf,
  type QuickAction,
  type QuickView,
  radiusOf,
  WIN_POINTS,
} from "@web-games/two-player-core/games/20-quick-shot";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { Crosshair, Puff, RangeBackdrop, SHOT, Tile } from "./art";
import { heightOfBoard, rangeLayout, yOf } from "./geometry";
import "./quickShot.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const LOCK: QuickAction = { type: "lock" };
const PUFF_TICKS = 20;
const DULL_TICKS = 14;

const label = (props: SeatProps<QuickView, QuickAction>, recovering: boolean): string => {
  const { view, phase, isBot, seat } = props;
  if (view.winner !== null) return view.winner === seat ? text.sharp : text.outShot;
  if (phase === "countdown") return text.getReady;
  if (view.suddenDeath) return text.nextHit;
  if (recovering) return text.reloading;
  if (isBot) return text.botShoots;
  return view.range.stage === 1 ? text.lock : text.fire;
};

/** One seat of Quick Shot: its own range upright, a sweeping line in the seat colour and a tap pad. */
export function QuickSeat(props: SeatProps<QuickView, QuickAction>) {
  const { seat, view, mode, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => rangeLayout(size), [size]);
  const rival = seat === "p1" ? "p2" : "p1";
  const range = view.range;
  const recovering = view.tick < range.recoveryUntil;

  const [dullAt, setDullAt] = useState<number | null>(null);
  const tickRef = useRef(view.tick);
  tickRef.current = view.tick;
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    // One finger per seat: a second finger down at the same time is ignored.
    let active: number | null = null;
    return {
      down: (id, point) => {
        if (active !== null) return;
        active = id;
        if (submit(LOCK)) feel.emit("tap", { seat, x: point.x, y: point.y });
        else setDullAt(tickRef.current);
      },
      move: () => undefined,
      up: (id) => {
        if (id === active) active = null;
      },
      cancel: (id) => {
        if (id === active) active = null;
      },
    };
  }, [isBot, submit, feel, seat]);
  useSeatSink(sink);

  // Sound and sparks for each shot this seat fires.
  const lastShot = range.lastShot;
  const reported = useRef<number | null>(lastShot?.tick ?? null);
  useEffect(() => {
    if (!lastShot || lastShot.tick === reported.current) return;
    reported.current = lastShot.tick;
    const x = layout.left + lastShot.x * layout.scale;
    const y = layout.top + yOf(lastShot.y) * layout.scale;
    feel.emit(lastShot.hit === null ? "miss" : "score", { seat, x, y });
  }, [feel, lastShot, layout, seat]);

  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const sweeping = range.stage === 1;
  const lineX = sweeping ? view.marker : (range.lockedX ?? 0);
  const lineY = sweeping ? null : yOf(view.marker);
  const puffAge = lastShot ? view.tick - lastShot.tick : Number.POSITIVE_INFINITY;
  const dull = dullAt !== null && view.tick - dullAt < DULL_TICKS;

  return (
    <div
      class={`shot shot--${seat} shot--${state}`}
      data-testid={`shot-${seat}`}
      data-state={state}
      data-stage={range.stage}
      data-marker={view.marker.toFixed(1)}
      data-recovering={recovering ? "true" : "false"}
    >
      <svg
        class="shot__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.range, { points: view.points[seat], total: WIN_POINTS })}
      >
        <g transform={`translate(${layout.left} ${layout.top}) scale(${layout.scale})`}>
          <RangeBackdrop />
          {range.boards.map((board) => {
            const x = board.x;
            const y = yOf(heightOfBoard(board));
            return (
              <g
                key={board.id}
                data-testid={`board-${seat}-${board.id}`}
                data-x={x.toFixed(1)}
                data-height={heightOfBoard(board)}
                data-small={board.small ? "true" : "false"}
                data-points={pointsOf(board)}
                data-radius={radiusOf(board)}
                transform={`translate(${x.toFixed(2)} ${y})`}
              >
                <Tile small={board.small} cordLength={Math.max(8, y - radiusOf(board))} />
              </g>
            );
          })}
          <Crosshair colour={SHOT.seat[seat]} x={lineX} y={lineY} dim={recovering} />
          {lastShot && puffAge < PUFF_TICKS && !reducedMotion ? (
            <Puff x={lastShot.x} y={yOf(lastShot.y)} age={puffAge} hit={lastShot.hit !== null} />
          ) : null}
        </g>
        {lastShot ? (
          <circle
            data-testid={`shot-mark-${seat}`}
            data-hit={lastShot.hit === null ? "miss" : "hit"}
            data-at={lastShot.tick}
            cx={layout.left + lastShot.x * layout.scale}
            cy={layout.top + yOf(lastShot.y) * layout.scale}
            r={3}
            fill={lastShot.hit === null ? SHOT.cord : SHOT.bulb}
            opacity={0.5}
          />
        ) : null}
      </svg>
      <GameScore
        label={text.points}
        value={view.points[seat]}
        of={WIN_POINTS}
        data-testid={`shot-score-${seat}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.points[rival]}
        data-testid={`shot-rival-${seat}`}
      />
      <GameHint class={dull ? "shot__hint--dull" : ""} data-testid={`shot-label-${seat}`}>
        {label(props, recovering)}
      </GameHint>
    </div>
  );
}
