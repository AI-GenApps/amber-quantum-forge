import type { GestureSink } from "@web-games/two-player-core";
import {
  EDGE_Y,
  type FrogAction,
  type FrogFliesView,
  MEADOW_W,
} from "@web-games/two-player-core/games/51-frog-flies";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameScore, TurnPrompt } from "../../layout";
import { sideName } from "../../shell/seats";
import { FlyArt, Frog, LandingRing, Meadow, ReadyRing } from "./art";
import "./frogFlies.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import {
  clampSlide,
  cooldownShare,
  frameFor,
  POINT_GOAL,
  SEAT_COLOUR,
  seatName,
  wordsFor,
} from "./frame";
import { text } from "./messages";
import { makeFrogSink } from "./sink";
import { useFrogFeel } from "./useFrogFeel";

const BOTTOM = EDGE_Y.p1;
const TOP = EDGE_Y.p2;

/** One seat of Frog Flies: the whole meadow upright with your frog at the bottom, a finger to slide and tap. */
export function FrogSeat(props: SeatProps<FrogFliesView, FrogAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size, props.online === true), [size, props.online]);
  const [touched, setTouched] = useState(false);
  const frogX = useRef(view.me.x);
  frogX.current = view.me.x;
  const held = useRef<ReturnType<typeof makeFrogSink> | null>(null);
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) {
      held.current = null;
      return null;
    }
    held.current = makeFrogSink(frame, submit, () => frogX.current, setTouched);
    return held.current.sink;
  }, [isBot, frame, submit]);
  useSeatSink(sink);

  // A finger already down when the countdown ends starts sliding at once.
  useEffect(() => {
    const x = held.current?.held();
    if (phase === "playing" && x != null) submit({ type: "slide", x });
  }, [phase, submit]);

  useFrogFeel(seat, view, frame, feel, !isBot);
  const { me, rival, fly, points } = view;
  const words = wordsFor(view.result, seat, isBot, phase, me.stun > 0, touched, mode);
  const incoming = rival.phase !== "idle";
  const aiming = !isBot && touched && Math.abs(me.targetX - me.x) > 1;

  return (
    <div
      class={`ff ff--${seat}`}
      data-testid={`ff-${seat}`}
      data-reduced={reducedMotion ? "true" : "false"}
      data-result={view.result ?? "none"}
      style={{
        "--duo-side": `${Math.max(62, Math.floor((size.width - MEADOW_W * frame.scale) / 2))}px`,
      }}
    >
      <svg
        class="ff__meadow"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        role="img"
        aria-label={fill(text.meadow, {
          viewer: seatName(seat),
          own: sideName(mode, seat),
          ownPoints: points.you,
          rival: sideName(mode, rivalSeat),
          rivalPoints: points.rival,
          goal: POINT_GOAL,
        })}
      >
        <Meadow frame={frame} />
        {incoming ? <LandingRing x={rival.x} y={BOTTOM} testId={`ff-landing-${seat}`} /> : null}
        {aiming ? (
          <path
            data-testid={`ff-target-${seat}`}
            data-x={clampSlide(me.targetX).toFixed(1)}
            d={`M${clampSlide(me.targetX)} ${BOTTOM - 14}l-3 -4h6z`}
            fill={SEAT_COLOUR[seat]}
            opacity={0.85}
          />
        ) : null}
        <Frog
          seat={rivalSeat}
          x={rival.x}
          y={TOP}
          rival
          stunned={rival.stun > 0}
          len={rival.len}
          tip={rival.tip}
          testId={`ff-frog-rival-${seat}`}
        />
        {fly.present ? (
          <FlyArt
            x={fly.x}
            y={fly.y}
            vx={fly.vx}
            vy={fly.vy}
            flap={!reducedMotion}
            testId={`ff-fly-${seat}`}
          />
        ) : null}
        <Frog
          seat={seat}
          x={me.x}
          y={BOTTOM}
          rival={false}
          stunned={me.stun > 0}
          len={me.len}
          tip={me.tip}
          testId={`ff-frog-me-${seat}`}
        />
        {!isBot && me.phase === "idle" && me.cooldown > 0 ? (
          <ReadyRing
            share={1 - cooldownShare(me.cooldown)}
            x={me.x}
            y={BOTTOM}
            testId={`ff-ring-${seat}`}
          />
        ) : null}
      </svg>
      <GameScore
        label={sideText(mode, seat, text.yourPoints, text.pointsOf)}
        value={points.you}
        of={POINT_GOAL}
        data-testid={`ff-points-you-${seat}`}
        data-points={points.you}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[seat]}` }}
      />
      <GameScore
        corner="right"
        label={sideText(mode, rivalSeat, text.yourPoints, text.pointsOf)}
        value={points.rival}
        of={POINT_GOAL}
        data-testid={`ff-points-rival-${seat}`}
        data-points={points.rival}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[rivalSeat]}` }}
      />
      <TurnPrompt
        class={
          props.online && size.width - MEADOW_W * frame.scale < 180
            ? "ff__hint"
            : `duo-hud--side duo-hud--right ff__label--${words.tone}`
        }
        data-testid={`ff-label-${seat}`}
      >
        {words.text}
      </TurnPrompt>
    </div>
  );
}
