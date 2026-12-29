import type { GestureSink, Point, Seat } from "@web-games/two-player-core";
import {
  clampTarget,
  NET_Y,
  type VolleyAction,
  type VolleyView,
} from "@web-games/two-player-core/games/46-crab-volley";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { BallMarker, BallShadow, BeachBall, Court, Crab, SandPuff, SEAT_COLOUR } from "./art";
import "./crabVolley.css";
import {
  ballDrawY,
  captionFor,
  type Frame,
  frameFor,
  POINT_GOAL,
  toPixel,
  toWorld,
  WORLD,
} from "./frame";

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** One finger runs the crab: the target follows the finger, lifting it stops the crab. */
const makeSink = (
  frame: Frame,
  submit: (action: VolleyAction) => boolean,
  onTarget: (target: Point | null) => void,
  onTap: (pixel: Point) => void,
): GestureSink => {
  let active: number | null = null;
  const aim = (pixel: Point): void => {
    const world = toWorld(frame, pixel);
    onTarget(frame.middle === undefined ? world : clampTarget(world.x, world.y));
    submit({ type: "move", x: world.x, y: world.y });
  };
  const lift = (id: number): void => {
    if (active !== id) return;
    active = null;
    onTarget(null);
    submit({ type: "release" });
  };
  return {
    down(id, point) {
      if (active !== null || (frame.middle !== undefined && point.y < frame.middle)) return;
      active = id;
      onTap(point);
      aim(point);
    },
    move(id, point) {
      if (active === id) aim(point);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** Sound, buzz and sparks for this seat's hits and for the points. */
const useFeedback = (
  { seat, view, feel }: Pick<SeatProps<VolleyView, VolleyAction>, "seat" | "view" | "feel">,
  frame: Frame,
): void => {
  const seen = useRef({
    touches: view.ball.touches,
    mine: view.points[seat],
    rival: view.points[other(seat)],
  });
  useEffect(() => {
    const before = seen.current;
    const mine = view.points[seat];
    const rival = view.points[other(seat)];
    seen.current = { touches: view.ball.touches, mine, rival };
    if (view.ball.touches > before.touches && view.ball.lastHitter === seat) {
      const at = toPixel(frame, view.crabs[seat]);
      feel.emit("tap", { seat, x: at.x, y: at.y });
    }
    const spot = view.last ? toPixel(frame, view.last) : { x: frame.ox, y: frame.oy };
    if (mine > before.mine) feel.emit("score", { seat, x: spot.x, y: spot.y });
    else if (rival > before.rival) feel.emit("miss");
  }, [view, seat, feel, frame]);
};

/** Height kept under the court for the two scores. */
const SCORE_BAND = 44;

/** One seat of Crab Volley: its half of the sand court, upright, with a finger-driven crab. */
export function CrabSeat(props: SeatProps<VolleyView, VolleyAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
  const rival = other(seat);
  // The court stops above the score row.
  const online = props.online === true;
  const frame = useMemo(
    () =>
      online
        ? frameFor(size, true)
        : frameFor({ width: size.width, height: size.height - SCORE_BAND }),
    [size, online],
  );
  const [target, setTarget] = useState<Point | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeSink(frame, submit, setTarget, (pixel) =>
            feel.emit("tap", { seat, x: pixel.x, y: pixel.y }),
          ),
    [isBot, frame, submit, feel, seat],
  );
  useSeatSink(sink);
  useFeedback(props, frame);

  const { ball } = view;
  const crab = view.crabs[seat];
  const drawY = ballDrawY(ball.y, ball.z);
  const live = view.phase === "rally" || view.last === null;
  const showBall = live && (online || (ball.y >= NET_Y + 1 && drawY >= WORLD.top + 3));
  const edge = Math.max(WORLD.left + 6, Math.min(WORLD.right - 6, ball.x));
  const caption = captionFor(view, seat, phase, isBot, mode);
  const landed =
    view.phase === "pause" && view.last && (online || view.last.y >= NET_Y - 1) ? view.last : null;
  const spin = reducedMotion ? 0 : (view.tick * 3) % 360;
  const pips = (count: number, colour: string, testId: string) => (
    <span class="cv__pips" data-testid={testId} data-points={count}>
      {Array.from({ length: POINT_GOAL }, (_, i) => (
        <i
          key={i}
          class={i < count ? "cv__pip cv__pip--on" : "cv__pip"}
          style={i < count ? { background: colour } : undefined}
        />
      ))}
    </span>
  );

  return (
    <div
      class={`cv cv--${seat}`}
      data-testid={`cv-${seat}`}
      data-reduced={reducedMotion ? "true" : "false"}
      data-phase={view.phase}
      data-touches={ball.touches}
      data-points-mine={view.points[seat]}
      data-points-rival={view.points[rival]}
      data-over={view.over ? "true" : "false"}
    >
      <svg
        class="cv__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={
          online
            ? "Beach court with your crab below the net"
            : "Your half of the beach court, with your crab and the net at the top"
        }
      >
        <g
          transform={`translate(${frame.ox} ${frame.oy}) scale(${frame.scale}) translate(${-WORLD.left} ${-WORLD.top})`}
        >
          <Court seat={seat} online={online} />
          {target ? (
            <circle
              class="cv__target"
              data-testid={`cv-target-${seat}`}
              cx={target.x}
              cy={target.y}
              r="3.4"
            />
          ) : null}
          {landed ? (
            <SandPuff
              x={landed.x}
              y={landed.y}
              colour={SEAT_COLOUR[landed.winner]}
              animate={!reducedMotion}
            />
          ) : null}
          {live ? <BallShadow x={ball.x} y={ball.y} z={ball.z} /> : null}
          {online && (
            <Crab
              seat={rival}
              x={view.crabs[rival].x}
              y={view.crabs[rival].y}
              running={view.crabs[rival].speed > 0.05}
              animate={!reducedMotion}
            />
          )}
          <Crab
            seat={seat}
            x={crab.x}
            y={crab.y}
            running={crab.speed > 0.05}
            animate={!reducedMotion}
          />
          {showBall ? (
            <g
              data-testid={`cv-ball-${seat}`}
              data-x={ball.x.toFixed(1)}
              data-y={ball.y.toFixed(1)}
              data-z={ball.z.toFixed(1)}
            >
              <BeachBall x={ball.x} y={drawY} r={4 + Math.min(ball.z, 50) * 0.02} spin={spin} />
            </g>
          ) : live ? (
            <BallMarker x={edge} y={WORLD.top + 3.2} />
          ) : null}
        </g>
      </svg>
      {!online && (
        <>
          <p class="duo-hud duo-hud--score duo-hud--foot duo-hud--left">
            <span class="duo-hud__label">{sideName(mode, seat)}</span>
            <strong
              class="duo-hud__value"
              style={{ color: SEAT_COLOUR[seat] }}
              data-testid={`cv-points-${seat}`}
            >
              {view.points[seat]}
            </strong>
            {pips(view.points[seat], SEAT_COLOUR[seat], `cv-pips-${seat}`)}
          </p>
          <p class="duo-hud duo-hud--score duo-hud--foot duo-hud--right">
            <span class="duo-hud__label">{opponentName(mode, seat)}</span>
            <strong
              class="duo-hud__value"
              style={{ color: SEAT_COLOUR[rival] }}
              data-testid={`cv-rival-${seat}`}
            >
              {view.points[rival]}
            </strong>
            {pips(view.points[rival], SEAT_COLOUR[rival], `cv-rival-pips-${seat}`)}
          </p>
        </>
      )}
      <GameHint class={`cv__caption--${caption.tone}`} data-testid={`cv-caption-${seat}`}>
        {caption.text}
        {caption.why ? (
          <small style={online ? { display: "block" } : undefined} data-testid={`cv-why-${seat}`}>
            {caption.why}
          </small>
        ) : null}
      </GameHint>
    </div>
  );
}
