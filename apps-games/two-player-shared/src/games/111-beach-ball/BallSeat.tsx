import type { GestureSink } from "@web-games/two-player-core";
import {
  type BallAction,
  type BallView,
  POOL_W,
} from "@web-games/two-player-core/games/111-beach-ball";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { boardViewer, sideName } from "../../shell/seats";
import { playText } from "../messages/play";
import { Ball, Lagoon, Swimmer } from "./art";
import { text } from "./messages";
import "./beachBall.css";
import {
  captionFor,
  frameFor,
  type PoolFrame,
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

/** One seat of Otter Splash: the whole pool upright, this seat's end at the bottom. */
export function BallSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion, scores } = props;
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
  const caption = captionFor(view, phase, isBot, mode);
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
      style={{ "--duo-side": `${Math.floor((size.width - POOL_W * frame.scale) / 2)}px` }}
    >
      <svg
        class="bb__pool"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.lagoon, {
          viewer: boardViewer(seat, props.online),
          me: sideName(mode, seat),
          mine: scores[seat],
          them: sideName(mode, rival),
          theirs: scores[rival],
          seconds,
        })}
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
      <GameScore
        class="duo-hud--side"
        label={playText.time}
        value={`${seconds}s`}
        data-testid={`bb-clock-${seat}`}
      />
      <GameHint
        class={`duo-hud--side duo-hud--right bb__caption--${caption.tone}`}
        data-testid={`bb-caption-${seat}`}
      >
        {caption.text}
      </GameHint>
    </div>
  );
}
