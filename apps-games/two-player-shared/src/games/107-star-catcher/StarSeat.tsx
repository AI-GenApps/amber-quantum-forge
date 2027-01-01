import {
  createJoystick,
  type GestureSink,
  type Point,
  type Seat,
} from "@web-games/two-player-core";
import type {
  StarAction,
  StarCatcherView,
} from "@web-games/two-player-core/games/107-star-catcher";
import { STARTS, WIDTH } from "@web-games/two-player-core/games/107-star-catcher";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { boardViewer, opponentName, sideName } from "../../shell/seats";
import { playText } from "../messages/play";
import {
  backIn,
  frameFor,
  pipsOf,
  SEAT_COLOUR,
  STICK_RADIUS,
  stickToSteer,
  toPixel,
} from "./field";
import { text } from "./messages";
import { BlackHole, Comet, GoldStar, Space } from "./StarArt";
import "./starCatcher.css";

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** A floating stick: planted where the thumb lands, tilted by the drag, one finger per seat. */
interface StickDraw {
  /** Where the thumb planted the stick, and the tilt from -1 to 1 in screen directions. */
  readonly origin: Point;
  readonly tilt: Point;
}

const makeSink = (
  submit: (action: StarAction) => boolean,
  onStick: (draw: StickDraw | null) => void,
  onPlant: (at: Point) => void,
): GestureSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last = { x: 0, y: 0 };
  const send = (force: boolean): void => {
    const steer = stickToSteer(stick.value());
    if (!force && steer.x === last.x && steer.y === last.y) return;
    last = steer;
    submit({ type: "steer", ...steer });
    const origin = stick.origin();
    if (origin) onStick({ origin, tilt: { x: steer.x, y: -steer.y } });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    onStick(null);
    last = { x: 0, y: 0 };
    submit({ type: "release" });
  };
  return {
    down(id, point, time) {
      if (stick.pointerId() !== null) return;
      stick.down(id, point, time);
      onPlant(point);
      send(true);
    },
    move(id, point, time) {
      if (stick.pointerId() !== id) return;
      stick.move(id, point, time);
      send(false);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** Sound and buzz for what changed since the last view; the first seat reports for both. */
const useCatchFeel = (
  {
    seat,
    view,
    feel,
    frame,
  }: Pick<SeatProps<StarCatcherView, StarAction>, "seat" | "view" | "feel"> & {
    frame: ReturnType<typeof frameFor>;
  },
  reported: boolean,
): void => {
  const before = useRef<StarCatcherView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!reported || !last || view.tick < last.tick) return;
    for (const who of ["own", "rival"] as const) {
      const now = view[who];
      const then = last[who];
      const at = { seat, ...toPixel(frame, now) };
      if (now.stun > 0 && then.stun === 0) feel.emit("hit", at);
      else if (now.stars > then.stars) {
        feel.emit(who === "own" ? "score" : "tap", { seat, ...toPixel(frame, last.star ?? now) });
      }
    }
  }, [seat, view, feel, frame, reported]);
};

/** One seat of Comet Swoop: the whole field upright, this seat's comet starting at the bottom. */
export function StarSeat(props: SeatProps<StarCatcherView, StarAction>) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = rivalOf(seat);
  const room = props.online === true;
  const wide = room && size.width > size.height * 1.6;
  const height = room && !wide ? size.height - 44 : size.height;
  const frame = useMemo(() => frameFor({ width: size.width, height }), [size.width, height]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeSink(submit, setDraw, (at) => feel.emit("tap", { seat, x: at.x, y: at.y })),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  useCatchFeel({ seat, view, feel, frame }, seat === "p1");

  const own = view.own;
  const label = isBot
    ? text.botFlies
    : phase === "countdown"
      ? playText.getReady
      : own.stun > 0
        ? fill(text.backIn, { seconds: backIn(own.stun).toFixed(1) })
        : draw
          ? ""
          : text.drag;
  const mine = pipsOf(own.stars, view.target);
  const theirs = pipsOf(view.rival.stars, view.target);
  const motion = !reducedMotion;
  // The dark space beside the walls, where the scores sit.
  const side = { "--duo-side": `${Math.floor((size.width - WIDTH * frame.scale) / 2)}px` };

  return (
    <div
      class={`stars stars--${seat}`}
      data-testid={`stars-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-stars-mine={own.stars}
      data-stars-rival={view.rival.stars}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="stars__field"
        width={size.width}
        height={height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.field, {
          viewer: boardViewer(seat, props.online),
          mine: own.stars,
          name: opponentName(mode, seat),
          theirs: view.rival.stars,
          target: view.target,
        })}
      >
        <Space frame={frame} tick={view.tick} still={!motion} />
        {view.holes.map((hole, index) => (
          <BlackHole
            key={index}
            hole={hole}
            tick={view.tick}
            spin={motion}
            testId={`star-hole-${index}-${seat}`}
          />
        ))}
        {view.star ? (
          <GoldStar star={view.star} tick={view.tick} pulse={motion} testId={`star-gold-${seat}`} />
        ) : null}
        <Comet
          comet={view.rival}
          colour={SEAT_COLOUR[rival]}
          testId={`star-comet-rival-${seat}`}
          motion={motion}
          start={STARTS.p2}
        />
        <Comet
          comet={own}
          colour={SEAT_COLOUR[seat]}
          testId={`star-comet-own-${seat}`}
          motion={motion}
          start={STARTS.p1}
        />
      </svg>
      {draw ? (
        <svg class="stars__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle
            class="stars-stick__base"
            cx={draw.origin.x}
            cy={draw.origin.y}
            r={STICK_RADIUS}
          />
          <circle
            class="stars-stick__knob"
            data-testid={`stars-knob-${seat}`}
            cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
            cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
            r="14"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      {room ? null : (
        <>
          <p class="duo-hud duo-hud--score duo-hud--side" style={side} aria-hidden="true">
            <span class="duo-hud__label">{sideName(mode, seat)}</span>
            <span class="stars__pips" data-testid={`stars-pips-mine-${seat}`}>
              {mine.map((full, i) => (
                <i key={i} class={full ? "stars__pip stars__pip--full" : "stars__pip"} />
              ))}
            </span>
          </p>
          <p
            class="duo-hud duo-hud--score duo-hud--side duo-hud--right"
            style={side}
            aria-hidden="true"
          >
            <span class="duo-hud__label">{opponentName(mode, seat)}</span>
            <span class="stars__pips" data-testid={`stars-pips-rival-${seat}`}>
              {theirs.map((full, i) => (
                <i key={i} class={full ? "stars__pip stars__pip--full" : "stars__pip"} />
              ))}
            </span>
          </p>
        </>
      )}
      <GameHint class={wide ? "stars__hint--side" : ""} data-testid={`stars-label-${seat}`}>
        {label}
      </GameHint>
    </div>
  );
}
