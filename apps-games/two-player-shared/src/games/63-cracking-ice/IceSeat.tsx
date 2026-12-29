import {
  createJoystick,
  type GestureSink,
  type Point,
  type Seat,
} from "@web-games/two-player-core";
import {
  COLS,
  FLOOR_H,
  FLOOR_W,
  type IceAction,
  type IceView,
} from "@web-games/two-player-core/games/63-cracking-ice";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { IceTile, RingPad, SEAT_COLOUR, Seal } from "./art";
import "./ice.css";
import {
  captionFor,
  heading,
  iceLayout,
  STICK_RADIUS,
  STRIP_BLEED,
  standing,
  toPixel,
  visibleRows,
} from "./layout";

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

interface StickDraw {
  readonly origin: Point;
  readonly knob: Point;
}

/** A floating stick: the thumb lands anywhere, the drag steers, lifting stops the seal. */
const makeSink = (
  submit: (action: IceAction) => boolean,
  onStick: (draw: StickDraw | null) => void,
  onPlant: (at: Point) => void,
): GestureSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last = { x: 0, y: 0 };
  const send = (force: boolean): void => {
    const value = stick.value();
    const x = Math.round(value.x * 100) / 100;
    // The joystick counts y downward; the core wants "up on my screen" positive.
    const y = Math.round(-value.y * 100) / 100;
    if (!force && x === last.x && y === last.y) return;
    last = { x, y };
    submit({ type: "steer", x, y });
  };
  const draw = (): void => {
    const origin = stick.origin();
    if (!origin) {
      onStick(null);
      return;
    }
    const value = stick.value();
    onStick({
      origin,
      knob: { x: origin.x + value.x * STICK_RADIUS, y: origin.y + value.y * STICK_RADIUS },
    });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    last = { x: 0, y: 0 };
    submit({ type: "release" });
    onStick(null);
  };
  return {
    down(id, point, time) {
      if (stick.pointerId() !== null) return;
      stick.down(id, point, time);
      onPlant(point);
      draw();
      send(true);
    },
    move(id, point, time) {
      if (stick.pointerId() !== id) return;
      stick.move(id, point, time);
      draw();
      send(false);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** A fall is a splash and a thud for whoever fell, and a cheer for the other seat. */
const useFallFeedback = (
  { seat, view, feel }: Pick<SeatProps<IceView, IceAction>, "seat" | "view" | "feel">,
  layout: ReturnType<typeof iceLayout>,
): void => {
  const was = useRef({ mine: false, rival: false });
  useEffect(() => {
    const now = standing(view, seat);
    const before = was.current;
    was.current = { mine: now.mine, rival: now.rival };
    if (now.mine && !before.mine) {
      const at = toPixel(layout, view.skaters[seat]);
      feel.emit("lose", { seat, x: at.x, y: at.y });
    } else if (now.rival && !before.rival) {
      const at = toPixel(layout, view.skaters[other(seat)]);
      feel.emit("hit", { seat, x: at.x, y: at.y });
    }
  }, [view, seat, feel, layout]);
};

/** One seat of Cracking Ice: its half of the floor, upright, with a floating thumb stick. */
export function IceSeat(props: SeatProps<IceView, IceAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
  const rival = other(seat);
  const online = props.online === true;
  const layout = useMemo(() => iceLayout(size, online), [size, online]);
  const [stick, setStick] = useState<StickDraw | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeSink(submit, setStick, (point) => feel.emit("tap", { seat, x: point.x, y: point.y })),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  useFallFeedback(props, layout);

  const rows = visibleRows(layout);
  const mine = view.skaters[seat];
  const theirs = view.skaters[rival];
  const caption = captionFor(view, seat, phase, isBot, mode);
  const now = standing(view, seat);
  const result = !now.over
    ? "open"
    : now.mine && now.rival
      ? "draw"
      : now.mine
        ? "lost"
        : now.rival
          ? "won"
          : "draw";
  const wide = online && size.width >= 720 && size.height < 400;
  const padY = layout.bottom + (online ? 42 : 54);

  return (
    <div
      class={`ice ice--${seat}`}
      data-testid={`ice-${seat}`}
      data-result={result}
      data-reach-mine={view.reach[seat]}
      data-reach-rival={view.reach[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="ice__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={
          online
            ? "Full ice floor with both seal pups"
            : "Your half of the ice floor with your seal pup at the bottom"
        }
      >
        <rect
          class="ice__water"
          x="0"
          y={-STRIP_BLEED}
          width={size.width}
          height={size.height + STRIP_BLEED}
        />
        <path
          class="ice__wave"
          d={`M0 ${layout.bottom + 90} q${size.width / 8} -8 ${size.width / 4} 0 t${size.width / 4} 0 t${size.width / 4} 0 t${size.width / 4} 0`}
        />
        <RingPad seat={seat} x={size.width / 2} y={padY} r={30} />
        <g
          transform={`translate(${layout.left} ${toPixel(layout, { x: 0, y: 0 }).y}) scale(${layout.scale})`}
        >
          <rect
            class="ice__lip"
            x="-2.4"
            y="-2.4"
            width={FLOOR_W + 4.8}
            height={FLOOR_H + 4.8}
            rx="5"
          />
          {rows.map((row) =>
            Array.from({ length: COLS }, (_, col) => {
              const index = row * COLS + col;
              return (
                <IceTile
                  key={index}
                  index={index}
                  value={view.tiles[index] ?? 0}
                  animate={!reducedMotion}
                />
              );
            }),
          )}
          <Seal
            testId={`ice-seal-rival-${seat}`}
            seat={rival}
            x={theirs.x}
            y={theirs.y}
            angle={heading(theirs.vx, theirs.vy, -1)}
            fallen={theirs.fallen}
            moving={Math.hypot(theirs.vx, theirs.vy) > 4}
          />
          <Seal
            testId={`ice-seal-me-${seat}`}
            seat={seat}
            x={mine.x}
            y={mine.y}
            angle={heading(mine.vx, mine.vy, 1)}
            fallen={mine.fallen}
            moving={Math.hypot(mine.vx, mine.vy) > 4}
          />
        </g>
        {stick ? (
          <g data-testid={`ice-stick-${seat}`}>
            <circle
              class="ice-stick__base"
              cx={stick.origin.x}
              cy={stick.origin.y}
              r={STICK_RADIUS}
            />
            <circle
              class="ice-stick__knob"
              cx={stick.knob.x}
              cy={stick.knob.y}
              r="15"
              style={{ fill: SEAT_COLOUR[seat] }}
            />
          </g>
        ) : null}
      </svg>
      <p
        class="duo-hud ice__reach"
        style={
          wide
            ? { left: "19%", bottom: "48%" }
            : online
              ? { top: "6px", bottom: "auto" }
              : undefined
        }
        data-testid={`ice-reach-${seat}`}
      >
        <span class="duo-hud__label">Reachable tiles: </span>
        <span style={{ color: seat === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}>
          {sideName(mode, seat)} {view.reach[seat]}
        </span>
        <span class="duo-hud__label"> / </span>
        <span style={{ color: rival === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}>
          {opponentName(mode, seat)} {view.reach[rival]}
        </span>
      </p>
      <GameHint
        style={wide ? { left: "81%", bottom: "48%" } : online ? { bottom: "6px" } : undefined}
        class={`ice__caption--${caption.tone}`}
        data-testid={`ice-caption-${seat}`}
      >
        {caption.text}
      </GameHint>
    </div>
  );
}
