import type { GestureSink, Point, Seat } from "@web-games/two-player-core";
import {
  AIM_TICKS,
  FLICK_CAP,
  PUCKS_PER_SEAT,
  PULL_MIN,
  type SlingAction,
  type SlingView,
} from "@web-games/two-player-core/games/68-sling-puck";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { Badge, Band, IceDefs, Puck, Rink } from "./Art";
import { boxOf, originOf, puckAt, pullBetween, rinkToSeat, seatToRink, VB } from "./geometry";
import { text } from "./messages";
import { statusText } from "./status";
import "./sling.css";

const HINT_MS = 1600;
/** A change of velocity this big between two renders is a bounce off a wall, bar or puck. */
const BUMP = 45;
/** Fewest steps between two bump sounds. */
const BUMP_GAP = 6;

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** What the feel layer reacts to: which pucks are across, and how fast each moves. */
const snapshot = (view: SlingView) => ({
  across: new Map(view.pucks.map((p) => [p.id, p.across])),
  speed: new Map(view.pucks.map((p) => [p.id, { vx: p.vx, vy: p.vy }])),
});

/**
 * One seat of Glacier Flick: the whole rink upright in this seat's frame, its own pucks nearest. The
 * seat to move presses on one of its pucks, pulls back (a band stretches from the puck) and lifts
 * to flick it. One finger per seat; the shell turns the top copy and mirrors the touches.
 */
export function SlingSeat({
  seat,
  view,
  phase,
  mode,
  submit,
  feel,
  isBot,
  size,
  online,
  reducedMotion,
}: SeatProps<SlingView, SlingAction>) {
  const playing = phase === "playing";
  const live = playing && view.yourTurn && view.stage === "aim" && !isBot;
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef({ live, size, feel, seat, isBot, mode, view });
  latest.current = { live, size, feel, seat, isBot, mode, view };
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let active: { id: number; puck: number; at: Point; pull: number } | null = null;
    const toRink = (point: Point): Point => {
      const now = latest.current;
      return seatToRink(boxOf(box.current, now.size), originOf(box.current), point);
    };
    const tell = (text: string): void => {
      setHint(text);
      if (hintTimer.current) clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(null), HINT_MS);
    };
    return {
      down: (id, point) => {
        if (active !== null || !latest.current.live) return;
        const own = latest.current.view.pucks.filter((p) => p.own);
        const puck = puckAt(own, toRink(point));
        if (!puck) return;
        active = { id, puck: puck.id, at: { x: puck.x, y: puck.y }, pull: 0 };
        submit({ type: "aim", puck: puck.id, dx: 0, dy: 0 });
      },
      move: (id, point) => {
        if (!active || id !== active.id) return;
        const pull = pullBetween(active.at, toRink(point));
        active.pull = Math.hypot(pull.dx, pull.dy);
        submit({ type: "aim", puck: active.puck, ...pull });
      },
      up: (id) => {
        if (!active || id !== active.id) return;
        const short = active.pull < PULL_MIN;
        active = null;
        submit({ type: "release" });
        if (short) tell(text.pullFurther);
      },
      cancel: (id) => {
        if (!active || id !== active.id) return;
        active = null;
        submit({ type: "cancel" });
      },
    };
  }, [isBot, submit]);
  useSeatSink(sink);

  // Sounds and sparks: the flick, a puck crossing the barrier, a bounce. One seat voices each
  // event (the one that flicked, or the player's seat against the bot) so nothing sounds twice.
  const seen = useRef({ stage: view.stage, ...snapshot(view), bumpAt: -BUMP_GAP });
  useEffect(() => {
    const was = seen.current;
    const now = latest.current;
    const next = { stage: view.stage, ...snapshot(view), bumpAt: was.bumpAt };
    seen.current = next;
    if (now.isBot || (now.mode !== "bot" && view.turn !== now.seat)) return;
    const frame = boxOf(box.current, now.size);
    const origin = originOf(box.current);
    const at = (puck: Point) => ({ seat: now.seat, ...rinkToSeat(frame, origin, puck) });
    const launched = was.stage === "aim" && view.stage === "slide";
    const flicked = launched ? view.pucks.find((p) => p.id === view.last?.puck) : undefined;
    if (flicked) now.feel.emit("tap", at(flicked));
    for (const puck of view.pucks) {
      const before = was.across.get(puck.id);
      if (before !== undefined && before !== puck.across) {
        now.feel.emit(puck.across ? "score" : "hit", at(puck));
        return;
      }
    }
    if (view.stage !== "slide" || view.tick - was.bumpAt < BUMP_GAP) return;
    for (const puck of view.pucks) {
      const before = was.speed.get(puck.id);
      if (before && Math.hypot(puck.vx - before.vx, puck.vy - before.vy) > BUMP) {
        next.bumpAt = view.tick;
        now.feel.emit("tap", at(puck));
        return;
      }
    }
  }, [view]);

  const rival = rivalOf(seat);
  const rivalLabel = opponentName(mode, seat);
  const status = statusText(view, playing, isBot, hint, mode);
  const held = view.held;
  const heldPuck = held ? view.pucks.find((p) => p.id === held.puck) : undefined;
  const dim = view.stage === "aim" && !view.yourTurn;
  const clock =
    playing && view.yourTurn && view.stage === "aim" ? 1 - view.stageAge / AIM_TICKS : 0;
  const result = view.draw
    ? "draw"
    : view.winner === null
      ? "none"
      : view.winner === view.you
        ? "won"
        : "lost";
  return (
    <div
      data-online={online === true || undefined}
      class={`sp-seat sp-seat--${seat}${live ? " sp-seat--live" : ""}${view.stage === "over" ? " sp-seat--over" : ""}`}
      data-testid={`sling-${seat}`}
      data-phase={phase}
      data-stage={view.stage}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <div class="sp-head">
        <TurnPrompt class="duo-hud--inline" data-testid={`status-${seat}`}>
          {status}
        </TurnPrompt>
        <div
          class="sp-clock"
          aria-hidden="true"
          data-testid={`clock-${seat}`}
          data-fill={clock.toFixed(2)}
        >
          <i class="sp-clock__fill" style={{ width: `${Math.max(0, clock) * 100}%` }} />
        </div>
      </div>
      <div class="sp-rink-box" ref={box}>
        <svg
          class="sp-svg"
          viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={fill(text.rink, { across: view.across[seat], total: PUCKS_PER_SEAT })}
        >
          <IceDefs />
          <Rink seat={seat} />
          {view.pucks.map((puck) => (
            <Puck
              key={puck.id}
              puck={puck}
              tone={puck.own ? seat : rival}
              lit={live && puck.own}
              pulse={!reducedMotion}
              held={held?.puck === puck.id}
            />
          ))}
          {dim ? <rect x="0" y="0" width="100" height="170" rx="6" class="sp-dim" /> : null}
          {held && heldPuck ? <Band held={held} puck={heldPuck} /> : null}
          <Badge
            x={-20}
            y={34}
            tone={rival}
            label={rivalLabel}
            value={view.home[rival]}
            note={text.atHome}
            id={`home-${rival}-${seat}`}
          />
          <Badge
            x={-20}
            y={136}
            tone={seat}
            label={sideName(mode, seat)}
            value={view.home[seat]}
            note={text.atHome}
            id={`home-${seat}-${seat}`}
          />
          <g
            transform="translate(119 85)"
            data-testid={`flicks-${seat}`}
            data-flick={view.flicks[seat]}
          >
            <text y="-4" text-anchor="middle" class="sp-flick__label">
              {text.flick}
            </text>
            <text y="6" text-anchor="middle" class="sp-flick__value">
              {Math.min(
                view.flicks[seat] + (view.yourTurn && view.stage === "aim" ? 1 : 0),
                FLICK_CAP,
              )}
              /{FLICK_CAP}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
