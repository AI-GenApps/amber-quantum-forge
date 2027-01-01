import type { GestureSink } from "@web-games/two-player-core";
import {
  type ChaseAction,
  type ChaseView,
  ROOM_W,
} from "@web-games/two-player-core/games/48-cop-and-robber";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, TurnPrompt } from "../../layout";
import { boardViewer, sideName } from "../../shell/seats";
import { Beam, ClockDisc, Coin, Cop, Plant, Robber, Room } from "./art";
import "./copAndRobber.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import {
  actorsOf,
  captionFor,
  frameFor,
  type LegEnd,
  legEnded,
  litBy,
  type RoomFrame,
  SEAT_COLOUR,
  STICK_RADIUS,
  secondsLeft,
  toPixel,
} from "./frame";
import { text } from "./messages";
import { makeStickSink, type StickDraw } from "./stick";

type Props = SeatProps<ChaseView, ChaseAction>;

/**
 * Tracks the leg that just ended (for the caption) and, for the one seat that reports, the sound
 * and buzz of coins grabbed and of a catch or the clock running out.
 */
const useChaseFeel = ({ seat, view, feel }: Props, frame: RoomFrame, reported: boolean) => {
  const before = useRef<ChaseView | null>(null);
  const [ended, setEnded] = useState<LegEnd | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) {
      setEnded(null);
      return;
    }
    const over = legEnded(last, view);
    if (over) setEnded(over);
    else if (view.phase === "run" && last.phase !== "run") setEnded(null);
    if (!reported) return;
    const robber = toPixel(frame, actorsOf(view).robber);
    if (over) feel.emit(over.caught ? "hit" : "miss", { seat, ...robber });
    else if (view.phase === "run" && last.leg === view.leg && view.legCoins > last.legCoins) {
      feel.emit("score", { seat, ...robber });
    }
  }, [seat, view, feel, frame, reported]);
  return ended;
};

/** One seat of Cop and Robber: the whole room upright, a floating thumb stick, the lamp beam. */
export function ChaseSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const frame = useMemo(() => frameFor(size), [size]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeStickSink(submit, setDraw, (at) => feel.emit("tap", { seat, x: at.x, y: at.y })),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  const ended = useChaseFeel(props, frame, seat === "p1");

  const motion = !reducedMotion;
  const { robber, cop } = actorsOf(view);
  const robberSeat = view.role === "robber" ? seat : seat === "p1" ? "p2" : "p1";
  const copSeat = robberSeat === "p1" ? "p2" : "p1";
  const seconds = secondsLeft(view.legTicksLeft);
  const caption = captionFor(view, phase, isBot, ended);
  const rival = seat === "p1" ? "p2" : "p1";

  return (
    <div
      class={`cr cr--${seat}`}
      data-testid={`cr-${seat}`}
      data-phase={phase}
      data-leg-phase={view.phase}
      data-leg={view.leg}
      data-role={view.role}
      data-seconds={seconds}
      data-coins-mine={view.totals.you}
      data-coins-rival={view.totals.rival}
      data-reduced={reducedMotion ? "true" : "false"}
      style={{ "--duo-side": `${Math.floor((size.width - ROOM_W * frame.scale) / 2)}px` }}
    >
      <svg
        class="cr__room"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(view.role === "robber" ? text.roomRobber : text.roomCop, {
          viewer: boardViewer(seat, props.online),
          name: sideName(mode, seat),
          own: view.totals.you,
          rival: view.totals.rival,
          seconds,
        })}
      >
        <Room frame={frame} />
        {view.plants.map((plant, i) => (
          <Plant key={i} at={plant} testId={`cr-plant-${i}-${seat}`} />
        ))}
        <ClockDisc
          seconds={seconds}
          urgent={view.phase === "run" && seconds <= 5}
          testId={`cr-clock-${seat}`}
        />
        {view.coins.map((coin, i) => (
          <Coin key={i} at={coin} tick={view.tick} rock={motion} testId={`cr-coin-${i}-${seat}`} />
        ))}
        {view.phase === "run" ? <Beam cone={view.cone} seat={seat} flicker={motion} /> : null}
        <Robber
          at={robber}
          colour={SEAT_COLOUR[robberSeat]}
          testId={`cr-robber-${seat}`}
          motion={motion}
          lit={view.phase === "run" && litBy(view.cone, robber)}
        />
        <Cop
          at={cop}
          colour={SEAT_COLOUR[copSeat]}
          testId={`cr-cop-${seat}`}
          motion={motion}
          cone={view.cone}
        />
      </svg>
      {draw ? (
        <svg class="cr__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="cr-stick__base" cx={draw.origin.x} cy={draw.origin.y} r={STICK_RADIUS} />
          <circle
            class="cr-stick__knob"
            data-testid={`cr-knob-${seat}`}
            cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
            cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
            r="14"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <TurnPrompt
        class={`duo-hud--side cr__role cr__role--${view.role}`}
        data-testid={`cr-role-${seat}`}
        aria-hidden="true"
      >
        {view.role === "robber" ? text.robber : text.cop}
      </TurnPrompt>
      <p class="duo-hud duo-hud--score duo-hud--side" aria-hidden="true">
        <i class="cr__chip" />
        <span class="duo-hud__label">{sideText(mode, seat, text.yourCoins, text.coinsOf)}</span>
        <strong
          class="duo-hud__value"
          data-testid={`cr-purse-${seat}`}
          style={{ color: seat === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}
        >
          {view.totals.you}
        </strong>
      </p>
      <p class="duo-hud duo-hud--score duo-hud--side duo-hud--right" aria-hidden="true">
        <i class="cr__chip" />
        <span class="duo-hud__label">{sideText(mode, rival, text.yourCoins, text.coinsOf)}</span>
        <strong
          class="duo-hud__value"
          data-testid={`cr-rival-${seat}`}
          style={{ color: rival === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}
        >
          {view.totals.rival}
        </strong>
      </p>
      <GameHint
        class={`duo-hud--side duo-hud--right cr__caption cr__caption--${caption.tone}`}
        data-testid={`cr-caption-${seat}`}
      >
        {caption.text}
      </GameHint>
    </div>
  );
}
