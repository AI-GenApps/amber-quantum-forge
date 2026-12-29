import type { GestureSink, Seat } from "@web-games/two-player-core";
import {
  CENTRE_X,
  hullY,
  type ShieldAction,
  type ShieldView,
  shieldY,
  TELEGRAPH_TICKS,
} from "@web-games/two-player-core/games/41-shield-fleet";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { opponentName } from "../../shell/seats";
import { Boat, Cannonball, IncomingMarker, SEAT_COLOUR, Sea, Shield, Splash } from "./art";
import "./fleet.css";
import {
  aimLineX,
  barrelAngle,
  captionFor,
  MIDDLE_Y,
  originY,
  resultFor,
  type SeaLayout,
  STRIP_BLEED,
  seaLayout,
  toPixel,
  toSeaX,
} from "./layout";

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
/** Steps a splash stays on screen. */
const MARK_TICKS = 36;

/** One finger slides the shield: it follows the finger's x, and stays put when the finger lifts. */
const makeSink = (
  layout: SeaLayout,
  submit: (action: ShieldAction) => boolean,
  onTouch: (x: number, y: number) => void,
): GestureSink => {
  let active: number | null = null;
  const slide = (x: number): void => {
    submit({ type: "slide", x: toSeaX(layout, x) });
  };
  const lift = (id: number): void => {
    if (active === id) active = null;
  };
  return {
    down(id, point) {
      if (active !== null || (layout.middle !== undefined && point.y < layout.middle)) return;
      active = id;
      onTouch(point.x, point.y);
      slide(point.x);
    },
    move(id, point) {
      if (active === id) slide(point.x);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

interface Mark {
  readonly id: number;
  readonly kind: "block" | "hit";
  readonly x: number;
  readonly y: number;
  readonly tick: number;
}

/** Watches the counts: a block or a hit on this boat leaves a splash, and each plays its sound and buzz. */
const useShotMarks = (
  { seat, view, feel }: Pick<SeatProps<ShieldView, ShieldAction>, "seat" | "view" | "feel">,
  layout: SeaLayout,
): readonly Mark[] => {
  const rival = other(seat);
  const [marks, setMarks] = useState<readonly Mark[]>([]);
  const seen = useRef({
    blocks: view.blocks[seat],
    taken: view.hits[rival],
    scored: view.hits[seat],
    next: 1,
  });
  useEffect(() => {
    const before = seen.current;
    const now = {
      blocks: view.blocks[seat],
      taken: view.hits[rival],
      scored: view.hits[seat],
      next: before.next,
    };
    const fresh: Mark[] = [];
    const where = (kind: "block" | "hit", fallback: { x: number; y: number }) => {
      const event = view.events.find((e) => e.kind === kind && e.seat === seat);
      return event ? { x: event.x, y: event.y } : fallback;
    };
    if (now.blocks > before.blocks) {
      const at = where("block", { x: view.shields[seat], y: shieldY("p1") });
      fresh.push({ id: now.next++, kind: "block", ...at, tick: view.tick });
      const pixel = toPixel(layout, at);
      feel.emit("tap", { seat, x: pixel.x, y: pixel.y });
    }
    if (now.taken > before.taken) {
      const at = where("hit", { x: CENTRE_X, y: hullY("p1") });
      fresh.push({ id: now.next++, kind: "hit", ...at, tick: view.tick });
      const pixel = toPixel(layout, at);
      feel.emit("hit", { seat, x: pixel.x, y: pixel.y });
    }
    if (now.scored > before.scored) {
      const pixel = toPixel(layout, { x: CENTRE_X, y: hullY("p1") });
      feel.emit("score", { seat, x: pixel.x, y: pixel.y });
    }
    seen.current = now;
    if (fresh.length > 0) {
      setMarks((list) => [...list.filter((m) => view.tick - m.tick < MARK_TICKS), ...fresh]);
    }
  }, [view, seat, rival, feel, layout]);
  return marks.filter((m) => view.tick - m.tick >= 0 && view.tick - m.tick < MARK_TICKS);
};

/** One seat of Shield Fleet: its half of the sea, its boat at the bottom, its shield on the finger. */
export function ShieldSeat(props: SeatProps<ShieldView, ShieldAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
  const rival = other(seat);
  const online = props.online === true;
  const layout = useMemo(() => seaLayout(size, online), [size, online]);

  const sink = useMemo<GestureSink | null>(
    () => (isBot ? null : makeSink(layout, submit, (x, y) => feel.emit("tap", { seat, x, y }))),
    [isBot, layout, submit, feel, seat],
  );
  useSeatSink(sink);
  const marks = useShotMarks(props, layout);

  const mine = view.telegraphs[seat];
  const theirs = view.telegraphs[rival];
  const myHullY = hullY("p1");
  const rivalHullY = hullY("p2");
  const aimStart = online ? rivalHullY : MIDDLE_Y - 2;
  const edgeY = MIDDLE_Y + 3;
  const incoming = online ? [] : view.balls.filter((b) => b.shooter === rival && b.y < edgeY);
  const result = resultFor(view, seat);
  const caption = captionFor(view, seat, phase, isBot, mode);
  const hurt = marks.some((m) => m.kind === "hit");
  const warn = theirs ? 0.35 + 0.55 * (1 - theirs.left / TELEGRAPH_TICKS) : 0;

  return (
    <div
      class={`sf sf--${seat}`}
      data-testid={`sf-${seat}`}
      data-result={result}
      data-hits-mine={view.hits[seat]}
      data-hits-rival={view.hits[rival]}
      data-blocks-mine={view.blocks[seat]}
      data-blocks-rival={view.blocks[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="sf__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={
          online
            ? "Both fleets, with your boat and shield at the bottom"
            : "Your half of the sea, with your boat and shield at the bottom"
        }
      >
        <g transform={`translate(${layout.left} ${originY(layout)}) scale(${layout.scale})`}>
          <Sea
            from={online ? rivalHullY - 30 : MIDDLE_Y - STRIP_BLEED / layout.scale}
            to={myHullY + 30}
          />
          {theirs ? (
            <g
              data-testid={`sf-aim-${seat}`}
              data-target-x={theirs.targetX.toFixed(1)}
              data-left={theirs.left}
              style={{ opacity: warn }}
            >
              <line
                class="sf-aim"
                x1={aimLineX(rivalHullY, myHullY, theirs.targetX, aimStart)}
                y1={aimStart}
                x2={theirs.targetX}
                y2={myHullY - 1}
              />
              <circle class="sf-aim__target" cx={theirs.targetX} cy={myHullY - 1} r="3.4" />
            </g>
          ) : null}
          {online && (
            <>
              <g transform={`rotate(180 ${CENTRE_X} ${MIDDLE_Y})`}>
                <Boat
                  seat={rival}
                  angle={theirs ? -barrelAngle(theirs.targetX) : 0}
                  flash={theirs !== null}
                  hurt={false}
                />
              </g>
              <line class="sf-shield__lane" x1="2" x2="98" y1={shieldY("p2")} y2={shieldY("p2")} />
              <Shield seat={rival} x={view.shields[rival]} y={shieldY("p2")} />
            </>
          )}
          <Boat
            seat={seat}
            angle={mine ? barrelAngle(mine.targetX) : 0}
            flash={mine !== null}
            hurt={hurt && !reducedMotion}
          />
          <line class="sf-shield__lane" x1="2" x2="98" y1={shieldY("p1")} y2={shieldY("p1")} />
          <circle
            class="sf-shield__aim"
            data-testid={`sf-aim-point-${seat}`}
            cx={view.aims[seat]}
            cy={shieldY("p1")}
            r="1.8"
          />
          <Shield seat={seat} x={view.shields[seat]} y={shieldY("p1")} />
          {view.balls.map((ball) => (
            <Cannonball
              key={ball.id}
              id={ball.id}
              shooter={ball.shooter}
              x={ball.x}
              y={ball.y}
              vx={ball.vx}
              vy={ball.vy}
              trail={!reducedMotion}
            />
          ))}
          {marks.map((m) => (
            <Splash key={m.id} kind={m.kind} x={m.x} y={m.y} animate={!reducedMotion} />
          ))}
          {incoming.map((b) => (
            <IncomingMarker key={b.id} x={Math.max(4, Math.min(96, b.x))} y={edgeY + 3.4} />
          ))}
        </g>
      </svg>
      <p
        class="duo-hud duo-hud--score duo-hud--foot duo-hud--left"
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[seat]}` }}
      >
        {!online && (
          <>
            <span class="duo-hud__label">Hits</span>
            <strong class="duo-hud__value" data-testid={`sf-hits-${seat}`}>
              {view.hits[seat]}
            </strong>
            <span class="duo-hud__label">/ {view.target}</span>
          </>
        )}
        <small class="duo-hud__label" data-testid={`sf-blocks-${seat}`}>
          Blocks {view.blocks[seat]}
        </small>
      </p>
      <p
        class="duo-hud duo-hud--score duo-hud--foot duo-hud--right"
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[rival]}` }}
      >
        {!online && (
          <>
            <span class="duo-hud__label">{opponentName(mode, seat)}</span>
            <strong class="duo-hud__value" data-testid={`sf-rival-${seat}`}>
              {view.hits[rival]}
            </strong>
          </>
        )}
        <small class="duo-hud__label">Blocks {view.blocks[rival]}</small>
      </p>
      <GameHint
        style={
          online ? { padding: "5px 6px", fontSize: 12, maxWidth: "calc(100% - 190px)" } : undefined
        }
        class={`sf__caption--${caption.tone}`}
        data-testid={`sf-caption-${seat}`}
      >
        {caption.text}
      </GameHint>
    </div>
  );
}
