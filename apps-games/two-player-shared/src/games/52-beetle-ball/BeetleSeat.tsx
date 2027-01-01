import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  ARENA_W,
  type BeetleAction,
  type BeetleView,
} from "@web-games/two-player-core/games/52-beetle-ball";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameScore, TurnPrompt } from "../../layout";
import { sideName } from "../../shell/seats";
import { Arena, Beetle, Mite, MudBall } from "./art";
import "./beetleBall.css";
import { fill } from "../../i18n";
import {
  alarmOf,
  DUST_SPEED,
  frameFor,
  type HeadingMemory,
  headingOf,
  SEAT_COLOUR,
  STICK_RADIUS,
  seatName,
  secondsLeft,
  wordsFor,
} from "./frame";
import { text } from "./messages";
import { makeStickSink } from "./sink";
import { useBeetleFeel } from "./useBeetleFeel";

/** One seat of Beetle Ball: the whole arena upright, your base at the bottom, a floating stick under your thumb. */
export function BeetleSeat(props: SeatProps<BeetleView, BeetleAction>) {
  const { seat, view, phase, mode, scores, submit, feel, isBot, size, reducedMotion } = props;
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const [origin, setOrigin] = useState<Point | null>(null);
  const stick = useRef<ReturnType<typeof makeStickSink> | null>(null);
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) {
      stick.current = null;
      return null;
    }
    stick.current = makeStickSink(submit, setOrigin);
    return stick.current.sink;
  }, [isBot, submit]);
  useSeatSink(sink);

  // A thumb already down when the countdown ends starts the beetle at once.
  useEffect(() => {
    const held = stick.current?.held();
    if (phase === "playing" && held) submit({ type: "steer", x: held.x, y: held.y });
  }, [phase, submit]);

  const frame = useMemo(() => frameFor(size), [size]);
  useBeetleFeel(seat, view, frame, feel, !isBot);
  const myHeading = useRef<HeadingMemory>({ angle: 0 });
  const theirHeading = useRef<HeadingMemory>({ angle: 180 });
  const { me, rival, ball } = view;
  const pushing = Math.hypot(view.stick.x, view.stick.y);
  const mineAngle =
    pushing > 0.05
      ? headingOf(view.stick.x, -view.stick.y, myHeading.current, 0.05)
      : headingOf(me.vx, me.vy, myHeading.current);
  const theirAngle = headingOf(rival.vx, rival.vy, theirHeading.current);
  const words = wordsFor(view.result, seat, isBot, phase, me.stun > 0, origin !== null, mode);
  const dust = Math.hypot(ball.vx, ball.vy) > DUST_SPEED;

  return (
    <div
      class={`bb bb--${seat}`}
      data-testid={`bb-${seat}`}
      data-reduced={reducedMotion ? "true" : "false"}
      data-result={view.result ?? "none"}
      style={{
        "--duo-side": `${Math.max(62, Math.floor((size.width - ARENA_W * frame.scale) / 2))}px`,
      }}
    >
      <svg
        class="bb__arena"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        role="img"
        aria-label={fill(text.arena, {
          viewer: seatName(seat),
          own: sideName(mode, seat),
          ownGoals: scores[seat],
          rival: sideName(mode, rivalSeat),
          rivalGoals: scores[rivalSeat],
          seconds: secondsLeft(view.left),
        })}
      >
        <Arena frame={frame} seat={seat} />
        {view.mites.map((m, i) => (
          <Mite
            key={`${m.x}-${m.y}`}
            x={m.x}
            y={m.y}
            alarm={alarmOf(view, m)}
            pulse={!reducedMotion}
            testId={`bb-mite-${seat}-${i}`}
          />
        ))}
        <MudBall
          x={ball.x}
          y={ball.y}
          vx={ball.vx}
          vy={ball.vy}
          dust={dust && !reducedMotion}
          testId={`bb-ball-${seat}`}
        />
        <Beetle
          seat={rivalSeat}
          x={rival.x}
          y={rival.y}
          heading={theirAngle}
          stunned={rival.stun > 0}
          arrow={0}
          testId={`bb-beetle-rival-${seat}`}
        />
        <Beetle
          seat={seat}
          x={me.x}
          y={me.y}
          heading={mineAngle}
          stunned={me.stun > 0}
          arrow={Math.min(1, pushing)}
          testId={`bb-beetle-me-${seat}`}
        />
      </svg>
      {origin ? (
        <svg class="bb__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="bb-stick__base" cx={origin.x} cy={origin.y} r={STICK_RADIUS} />
          <circle
            class="bb-stick__knob"
            data-testid={`bb-knob-${seat}`}
            cx={origin.x + view.stick.x * STICK_RADIUS}
            cy={origin.y - view.stick.y * STICK_RADIUS}
            r={13}
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <GameScore
        label={text.time}
        value={`${secondsLeft(view.left)}s`}
        data-testid={`bb-clock-${seat}`}
        data-left={view.left}
      />
      <TurnPrompt
        class={`duo-hud--side duo-hud--right bb__label--${words.tone}`}
        data-testid={`bb-label-${seat}`}
      >
        {words.text}
      </TurnPrompt>
    </div>
  );
}
