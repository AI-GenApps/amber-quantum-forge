import type { GestureSink } from "@web-games/two-player-core";
import type { BallAction, BallView } from "@web-games/two-player-core/games/111-beach-ball";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { Ball, Lagoon, Swimmer } from "./art";
import "./beachBall.css";
import {
  captionFor,
  frameFor,
  type PoolFrame,
  pipsOf,
  SEAT_COLOUR,
  STICK_RADIUS,
  secondsLeft,
  toPixel,
} from "./frame";
import { makeSwimSink, type StickDraw } from "./stick";

type Props = SeatProps<BallView, BallAction>;

/** Sound and buzz for bumps and the start of a dash; the first seat reports for both. */
const useBumpFeel = ({ seat, view, feel }: Props, frame: PoolFrame, reported: boolean): void => {
  const before = useRef<BallView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!reported || !last || view.tick < last.tick) return;
    if (view.events.includes("hit")) feel.emit("tap", { seat, ...toPixel(frame, view.ball) });
    for (const who of ["me", "rival"] as const) {
      if (view[who].dash > last[who].dash) feel.emit("tap", { seat, ...toPixel(frame, view[who]) });
    }
  }, [seat, view, feel, frame, reported]);
};

const Pips = ({ goals, colour, testId }: { goals: number; colour: string; testId: string }) => (
  <span class="bb__pips" data-testid={testId} data-goals={goals}>
    {pipsOf(goals).map((on, i) => (
      <i
        key={i}
        class={on ? "bb__pip bb__pip--on" : "bb__pip"}
        style={on ? { background: colour } : undefined}
      />
    ))}
  </span>
);

/** One seat of Otter Splash: the whole pool upright, this seat's end at the bottom. */
export function BallSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, scores } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size), [size]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeSwimSink(submit, setDraw, (at) => feel.emit("tap", { seat, x: at.x, y: at.y })),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  useBumpFeel(props, frame, seat === "p1");

  const motion = !reducedMotion;
  const caption = captionFor(view, phase, isBot);
  const seconds = secondsLeft(view.clockLeft);

  return (
    <div
      class={`bb bb--${seat}`}
      data-testid={`bb-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-goals-mine={scores[seat]}
      data-goals-rival={scores[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="bb__pool"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Lagoon seen by ${seat === "p1" ? "Red" : "Blue"}: you ${scores[seat]} goals, rival ${scores[rival]}, ${seconds} seconds left in the round`}
      >
        <Lagoon
          frame={frame}
          own={SEAT_COLOUR[seat]}
          rival={SEAT_COLOUR[rival]}
          tick={view.tick}
          drift={motion}
        />
        <Swimmer
          at={view.rival}
          colour={SEAT_COLOUR[rival]}
          testId={`bb-swimmer-rival-${seat}`}
          motion={motion}
        />
        <Swimmer
          at={view.me}
          colour={SEAT_COLOUR[seat]}
          testId={`bb-swimmer-own-${seat}`}
          motion={motion}
        />
        <Ball
          x={view.ball.x}
          y={view.ball.y}
          vx={view.ball.vx}
          vy={view.ball.vy}
          spin={motion ? view.tick : 0}
          testId={`bb-ball-${seat}`}
        />
      </svg>
      {draw ? (
        <svg class="bb__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="bb-stick__base" cx={draw.origin.x} cy={draw.origin.y} r={STICK_RADIUS} />
          <circle
            class="bb-stick__knob"
            data-testid={`bb-knob-${seat}`}
            cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
            cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
            r="14"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <div class="bb__hud" aria-hidden="true">
        <Pips goals={scores[seat]} colour={SEAT_COLOUR[seat]} testId={`bb-pips-mine-${seat}`} />
        <p class="bb__clock" data-testid={`bb-clock-${seat}`}>
          {seconds}s
        </p>
        <Pips goals={scores[rival]} colour={SEAT_COLOUR[rival]} testId={`bb-pips-rival-${seat}`} />
      </div>
      <p class={`bb__caption bb__caption--${caption.tone}`} data-testid={`bb-caption-${seat}`}>
        {caption.text}
      </p>
    </div>
  );
}
