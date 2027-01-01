import type { GestureSink } from "@web-games/two-player-core";
import {
  BLADES_PER_LOG,
  type KnifeAction,
  type KnifeView,
  SEPARATION,
  WIN_POINTS,
} from "@web-games/two-player-core/games/30-knife-toss";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameScore, TurnPrompt } from "../../layout";
import { opponentName } from "../../shell/seats";
import { BladeArt, KNIFE, LogArt, Splinters } from "./art";
import { dotStates, flightProgress, logLayout, seatAngle, stuckPlace } from "./geometry";
import "./knifeToss.css";
import { text } from "./messages";

const THROW: KnifeAction = { type: "throw" };
/** How long the dull flash of an ignored tap and the clank mark stay on screen, in steps. */
const FLASH_TICKS = 14;
const SPLINTER_TICKS = 28;

const label = (props: SeatProps<KnifeView, KnifeAction>): string => {
  const { view, phase, isBot, seat } = props;
  if (view.winner !== null) return view.winner === seat ? text.master : text.outChopped;
  if (phase === "countdown") return text.getReady;
  if (view.suddenDeath) return text.nextBlade;
  if (view.hand[seat] === 0 && view.flying.every((f) => f.seat !== seat)) return text.nextLog;
  return isBot ? text.botThrows : text.tapThrow;
};

/** What happened on this seat's side lately, for the marks and the splinter burst. */
interface Marks {
  clankAt: number | null;
  stuckAt: number | null;
  splitAt: number | null;
}

/** One seat of Knife Toss: the shared log drawn upright, this seat's blades and a tap pad over the half. */
export function KnifeSeat(props: SeatProps<KnifeView, KnifeAction>) {
  const { seat, view, mode, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => logLayout(size), [size]);
  const rival = seat === "p1" ? "p2" : "p1";

  // Taps ignored by the cooldown or an empty hand only flash a dull dot.
  const [dullAt, setDullAt] = useState<number | null>(null);
  const latest = useRef({ tick: view.tick, layout });
  latest.current = { tick: view.tick, layout };

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              // Two fingers of one seat both throw; they share the 0.2 s cooldown in the core.
              if (submit(THROW)) feel.emit("tap", { seat, x: point.x, y: point.y });
              else setDullAt(latest.current.tick);
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // Sound and sparks for this seat's own blades; a log splitting is drawn in each seat's own log.
  const [marks, setMarks] = useState<Marks>({ clankAt: null, stuckAt: null, splitAt: null });
  const seen = useRef({ stuck: view.stuck[seat], lost: view.lost[seat], stage: view.stage });
  useEffect(() => {
    const before = seen.current;
    const now = { stuck: view.stuck[seat], lost: view.lost[seat], stage: view.stage };
    seen.current = now;
    const at = { seat, x: layout.cx, y: layout.cy + layout.radius };
    const next: Marks = { clankAt: null, stuckAt: null, splitAt: null };
    let changed = false;
    if (now.stage !== before.stage) {
      next.splitAt = view.tick;
      changed = true;
    } else {
      if (now.lost > before.lost) {
        feel.emit("miss", at);
        next.clankAt = view.tick;
        changed = true;
      }
      if (now.stuck > before.stuck) {
        feel.emit("score", at);
        next.stuckAt = view.tick;
        changed = true;
      }
    }
    if (changed) setMarks((old) => ({ ...old, ...clean(next) }));
  }, [feel, seat, layout, view.stuck, view.lost, view.stage, view.tick]);

  const ownGrip = KNIFE.seat[seat];
  const dots = dotStates(view, seat);
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const spin = seatAngle(seat, view.angle);
  const turning = Math.abs(view.omega) > 1;
  const dull = dullAt !== null && view.tick - dullAt < FLASH_TICKS;
  const armed = view.cooldown === 0 && view.hand[seat] > 0;
  const stuckLength = layout.radius * 0.62;
  const tipRadius = layout.radius * 0.8;
  const showMotion = !reducedMotion;

  return (
    <div
      class={`knife knife--${seat} knife--${state}`}
      data-testid={`knife-${seat}`}
      data-state={state}
      data-stage={view.stage}
    >
      <svg
        class="knife__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.log, {
          n: view.stage + 1,
          points: view.points[seat],
          total: WIN_POINTS,
        })}
      >
        <rect width={size.width} height={size.height} fill={KNIFE.field} />
        <ellipse
          cx={layout.cx}
          cy={layout.cy}
          rx={layout.radius * 1.5}
          ry={layout.radius * 1.5}
          fill={KNIFE.fieldDark}
        />
        {turning ? (
          <TurnArrow
            cx={layout.cx}
            cy={layout.cy}
            r={layout.radius * 1.26}
            sign={view.omega > 0 ? 1 : -1}
            seat={seat}
          />
        ) : null}
        <g transform={`translate(${layout.cx} ${layout.cy})`}>
          <g
            data-testid={`log-${seat}`}
            data-angle={view.angle.toFixed(1)}
            data-omega={view.omega.toFixed(1)}
          >
            <LogArt radius={layout.radius} spin={spin} />
          </g>
        </g>
        {view.blades.map((blade, index) => {
          const place = stuckPlace(seat, view.angle, blade.angle);
          const owner = blade.owner;
          return (
            <g
              // Blades on a log only ever grow in number, so the index names one for as long as the log lasts.
              key={`${view.stage}-${index}`}
              data-testid={`blade-${seat}-${index}`}
              data-owner={owner ?? "log"}
              data-at={blade.angle.toFixed(1)}
              transform={`translate(${layout.cx} ${layout.cy}) rotate(${(-place).toFixed(2)}) translate(${tipRadius} 0)`}
            >
              <BladeArt
                length={stuckLength}
                grip={owner === null ? KNIFE.dull : KNIFE.seat[owner]}
              />
            </g>
          );
        })}
        {view.flying.map((fly) => {
          const own = fly.seat === seat;
          const progress = flightProgress(fly, view.tick);
          const from = own ? layout.handY : layout.rivalY;
          const to = own ? layout.cy + tipRadius : layout.cy - tipRadius;
          const y = from + (to - from) * progress;
          return (
            <g
              key={`${fly.seat}-${fly.lands}`}
              data-testid={`flying-${seat}-${fly.seat}`}
              transform={`translate(${layout.cx} ${y.toFixed(1)}) rotate(${own ? 90 : -90})`}
            >
              <BladeArt
                length={own ? layout.bladeLength : stuckLength}
                grip={KNIFE.seat[fly.seat]}
              />
            </g>
          );
        })}
        {marks.clankAt !== null && view.tick - marks.clankAt < FLASH_TICKS ? (
          <Clank x={layout.cx} y={layout.cy + layout.radius} />
        ) : null}
        {showMotion && marks.splitAt !== null && view.tick - marks.splitAt < SPLINTER_TICKS ? (
          <g transform={`translate(${layout.cx} ${layout.cy})`}>
            <Splinters radius={layout.radius} age={view.tick - marks.splitAt} />
          </g>
        ) : null}
        {view.hand[seat] > 0 ? (
          <g
            data-testid={`next-blade-${seat}`}
            data-armed={armed ? "true" : "false"}
            transform={`translate(${layout.cx} ${layout.handY}) rotate(90)`}
          >
            <BladeArt length={layout.bladeLength} grip={ownGrip} dim={!armed} />
          </g>
        ) : null}
        <g data-testid={`ammo-${seat}`}>
          {Array.from({ length: BLADES_PER_LOG }, (_, i) => {
            const dot = dots[i];
            const x = layout.cx + (i - (BLADES_PER_LOG - 1) / 2) * 24;
            const fill =
              dot === "stuck"
                ? KNIFE.stuck
                : dot === "hand"
                  ? ownGrip
                  : dot === "lost"
                    ? KNIFE.lost
                    : "none";
            return (
              <circle
                // The seven beads of a log are fixed places, so the slot number is their identity.
                key={i}
                data-testid={`ammo-${seat}-${i}`}
                data-dot={dot ?? "none"}
                cx={x}
                cy={layout.dotsY}
                r={dull && dot === "hand" ? 5 : 8}
                fill={fill}
                stroke={dot === "flying" ? KNIFE.steel : KNIFE.lost}
                stroke-width={dot === "flying" ? 2 : 1}
                opacity={dull && dot === "hand" ? 0.45 : 1}
              />
            );
          })}
        </g>
      </svg>
      <GameScore
        label={text.points}
        value={view.points[seat]}
        of={WIN_POINTS}
        data-testid={`knife-score-${seat}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.points[rival]}
        data-testid={`knife-rival-${seat}`}
      />
      {/* "Tap to throw" teaches and leaves; the sudden death warning stays. */}
      <TurnPrompt
        class={view.suddenDeath ? "" : "duo-hud--teach"}
        data-testid={`knife-label-${seat}`}
      >
        {label(props)}
      </TurnPrompt>
      <p class="knife__spacing sr-only">{fill(text.spacing, { degrees: SEPARATION })}</p>
    </div>
  );
}

/** Keeps only the marks that were set, so an old mark survives while a new one is added. */
const clean = (marks: Marks): Partial<Marks> =>
  Object.fromEntries(Object.entries(marks).filter(([, value]) => value !== null));

/** A short clank cross where a blade hit another and fell. */
function Clank({ x, y }: { x: number; y: number }) {
  return (
    <g data-testid="clank" transform={`translate(${x} ${y})`}>
      <path
        d="M-14 -14L14 14M14 -14L-14 14"
        stroke={KNIFE.steel}
        stroke-width={4}
        stroke-linecap="round"
      />
      <path d="M-9 -9L9 9M9 -9L-9 9" stroke={KNIFE.heart} stroke-width={2} stroke-linecap="round" />
    </g>
  );
}

/** An arc with an arrow head that shows which way the log turns. */
function TurnArrow({
  cx,
  cy,
  r,
  sign,
  seat,
}: {
  cx: number;
  cy: number;
  r: number;
  sign: 1 | -1;
  seat: string;
}) {
  const end = sign === 1 ? -150 : -30;
  const start = sign === 1 ? -30 : -150;
  const point = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const a = point(start);
  const b = point(end);
  // Screen y grows downwards, so a decreasing angle turns counter-clockwise on screen (sweep 0).
  const sweep = sign === 1 ? 0 : 1;
  const tangent = ((end + (sign === 1 ? -90 : 90)) * Math.PI) / 180;
  const along = { x: Math.cos(tangent), y: Math.sin(tangent) };
  const head = [
    [b.x + along.x * 10, b.y + along.y * 10],
    [b.x - along.y * 6, b.y + along.x * 6],
    [b.x + along.y * 6, b.y - along.x * 6],
  ]
    .map(([x, y]) => `${x?.toFixed(1)},${y?.toFixed(1)}`)
    .join(" ");
  return (
    <g data-testid={`turn-${seat}`} data-direction={sign === 1 ? "ccw" : "cw"} opacity={0.75}>
      <path
        d={`M${a.x} ${a.y}A${r} ${r} 0 0 ${sweep} ${b.x} ${b.y}`}
        fill="none"
        stroke={KNIFE.heart}
        stroke-width={3}
        stroke-linecap="round"
      />
      <polygon points={head} fill={KNIFE.heart} />
    </g>
  );
}
