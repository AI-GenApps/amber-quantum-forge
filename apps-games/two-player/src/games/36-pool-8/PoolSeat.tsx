import {
  AIM_TICKS,
  BALL_R,
  type BallView,
  CUE_ID,
  PLACE_TICKS,
  type PoolAction,
  type PoolView,
  TABLE_W,
} from "@web-games/two-player-core/games/36-pool-8";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { sideName } from "../../shell/seats";
import { Ball } from "./BallArt";
import { frameFor, RAIL, rivalOf, SEAT_COLOUR, toPixel } from "./field";
import { Hud } from "./Hud";
import { makePoolSink } from "./pull";
import { statusOf } from "./status";
import { TableArt } from "./TableArt";
import "./pool.css";

/** The least room beside the table, in pixels, that holds the status line. */
const SIDE_ROOM = 70;

const colourOf = (ball: BallView, seat: PoolView["you"]): string => {
  if (ball.group === "cue") return "#f7f4ff";
  if (ball.group === "black") return "#1a1b2e";
  return SEAT_COLOUR[ball.group === "own" ? seat : rivalOf(seat)];
};

/** Sound, buzz and sparks for the shot, the pots and the fouls; seat 1's copy speaks for both seats. */
const usePoolFeel = ({
  seat,
  view,
  feel,
  size,
}: Pick<SeatProps<PoolView, PoolAction>, "seat" | "view" | "feel" | "size">): void => {
  const before = useRef<PoolView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (seat !== "p1" || !last || view.tick < last.tick) return;
    const frame = frameFor(size);
    const at = (b: BallView) => ({ seat, ...toPixel(frame, b) });
    const cue = view.balls.find((b) => b.id === CUE_ID);
    if (last.stage === "aim" && view.stage === "roll" && cue) feel.emit("tap", at(cue));
    for (const ball of view.balls) {
      const was = last.balls.find((b) => b.id === ball.id);
      if (!ball.potted || !was || was.potted) continue;
      feel.emit(ball.group === "cue" ? "miss" : ball.group === "black" ? "hit" : "score", at(was));
    }
  }, [seat, view, feel, size]);
};

/** One seat of Pool 8: the whole table upright, this seat's balls in its own colour. */
export function PoolSeat(props: SeatProps<PoolView, PoolAction>) {
  const { seat, view, phase, mode, isBot, submit, size, reducedMotion } = props;
  const frame = useMemo(() => frameFor(size), [size]);
  const now = useRef({ view, frame });
  now.current = { view, frame };
  const sink = useMemo(
    () => (isBot ? null : makePoolSink(() => now.current, submit)),
    [isBot, submit],
  );
  useSeatSink(sink);
  usePoolFeel(props);

  const cue = view.balls.find((b) => b.id === CUE_ID && !b.potted);
  const live = view.yourTurn && (view.stage === "aim" || view.stage === "place");
  const aim = view.aim;
  // Grass beside the table holds the status line, clear of the pockets and rail.
  const side = (size.width - (TABLE_W + RAIL * 2) * frame.scale) / 2;
  const limit = view.stage === "place" ? PLACE_TICKS : AIM_TICKS;
  const timeLeft = live ? Math.max(0, 1 - view.stageAge / limit) : 0;
  const first = new Set(live && view.stage === "aim" ? view.legalFirst : []);

  return (
    <div
      class={`pool pool--${seat}`}
      data-testid={`pool-${seat}`}
      data-phase={phase}
      data-stage={view.stage}
      data-turn={view.turn}
      data-shots={view.shotNo}
      data-live={live ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="pool__world"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Pool table seen by ${seat === "p1" ? "Red" : "Blue"}: ${sideName(mode, seat)} ${view.left[seat]} balls left`}
      >
        <TableArt seat={seat} />
        {aim && cue ? (
          <g
            class="pool-aim"
            data-testid={`pool-aim-${seat}`}
            data-power={aim.power.toFixed(2)}
            data-armed={aim.armed ? "true" : "false"}
            data-dx={aim.dx.toFixed(2)}
            data-dy={aim.dy.toFixed(2)}
          >
            {aim.armed ? (
              <>
                <line
                  class="pool-aim__line"
                  x1={aim.line[0].x}
                  y1={aim.line[0].y}
                  x2={aim.line[1].x}
                  y2={aim.line[1].y}
                />
                <circle class="pool-aim__ghost" cx={aim.line[1].x} cy={aim.line[1].y} r={BALL_R} />
              </>
            ) : null}
            <line
              class="pool-aim__band"
              x1={cue.x}
              y1={cue.y}
              x2={cue.x + aim.dx}
              y2={cue.y + aim.dy}
              stroke={aim.armed ? SEAT_COLOUR[seat] : "#a9abcb"}
              stroke-width={1.2 + aim.power * 2.2}
            />
            <circle
              class="pool-aim__finger"
              cx={cue.x + aim.dx}
              cy={cue.y + aim.dy}
              r="2.6"
              stroke={SEAT_COLOUR[seat]}
            />
          </g>
        ) : null}
        {view.balls
          .filter((b) => !b.potted)
          .map((b) => (
            <Ball
              key={b.id}
              ball={b}
              colour={colourOf(b, seat)}
              testId={`pool-ball-${seat}-${b.id}`}
              ring={(b.group === "cue" && live) || first.has(b.id)}
              ringColour={b.group === "cue" ? SEAT_COLOUR[seat] : "#ffd166"}
            />
          ))}
      </svg>
      <Hud view={view} />
      <div class="pool__timer" aria-hidden="true">
        <i
          data-testid={`pool-timer-${seat}`}
          data-left={timeLeft.toFixed(2)}
          style={{ width: `${timeLeft * 100}%` }}
        />
      </div>
      <p
        class={
          side >= SIDE_ROOM
            ? "duo-hud duo-hud--hint pool__status pool__status--side"
            : "duo-hud duo-hud--hint pool__status"
        }
        style={{ "--pool-side": `${Math.floor(side)}px` }}
        data-testid={`pool-status-${seat}`}
      >
        {isBot && phase === "playing" && !view.yourTurn
          ? "Bot plays here"
          : statusOf(view, mode, isBot)}
      </p>
    </div>
  );
}
