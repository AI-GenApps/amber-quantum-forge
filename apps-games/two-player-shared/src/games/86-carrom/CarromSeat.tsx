import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  AIM_TICKS,
  type CarromAction,
  type CarromView,
  PUCKS_PER_SEAT,
  PULL_MIN,
  SLIDE_TICKS,
  STRIKE_CAP,
} from "@web-games/two-player-core/games/86-carrom";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { useHudText } from "../../layout/Hud";
import { sideName } from "../../shell/seats";
import { Band, Board, Counter, Piece, QueenBadge, Slider, Striker } from "./Art";
import {
  boardToSeat,
  boxOf,
  nearStriker,
  onBoard,
  onSlideTrack,
  originOf,
  pullBetween,
  seatToBoard,
  slideFraction,
  VB,
} from "./geometry";
import { text } from "./messages";
import { statusText } from "./status";
import "./carrom.css";

const HINT_MS = 1600;
/** A change of velocity this big between two renders is a collision or a bounce. */
const BUMP = 30;
/** Fewest steps between two collision sounds. */
const BUMP_GAP = 6;
/** Board units a finger must move from the striker before the gesture is a slide or a pull. */
const DECIDE = 3;

/** What the feel layer reacts to: which pieces are down, and how fast each moves. */
const snapshot = (view: CarromView) => ({
  down: new Map(view.pieces.map((p) => [p.id, p.down])),
  speed: new Map(view.pieces.map((p) => [p.id, { vx: p.vx, vy: p.vy }])),
});

type Mode = "undecided" | "slide" | "pull";
interface Gesture {
  id: number;
  mode: Mode;
  /** Board point where the finger landed. */
  start: Point;
  /** The striker's place when the finger landed. */
  striker: Point;
  pull: number;
}

/**
 * One seat of Carrom: the whole board upright in this seat's frame, its own baseline nearest.
 * The seat to move slides the striker along the baseline (the bar under the board or the slot),
 * then presses on it, pulls back and lifts to strike. One finger per seat; the shell turns the
 * top copy and mirrors the touches.
 */
export function CarromSeat({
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
}: SeatProps<CarromView, CarromAction>) {
  const limit = online ? 2 * STRIKE_CAP : STRIKE_CAP;
  const playing = phase === "playing";
  const aiming = view.stage === "slide" || view.stage === "aim";
  const live = playing && view.yourTurn && aiming && !isBot && view.striker !== null;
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
    let active: Gesture | null = null;
    const toBoard = (point: Point): Point => {
      const now = latest.current;
      return seatToBoard(boxOf(box.current, now.size), originOf(box.current), point);
    };
    const tell = (text: string): void => {
      setHint(text);
      if (hintTimer.current) clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(null), HINT_MS);
    };
    const follow = (gesture: Gesture, at: Point): void => {
      if (gesture.mode === "slide") {
        submit({ type: "slide", x: slideFraction(at.x) });
      } else if (gesture.mode === "pull") {
        const pull = pullBetween(gesture.striker, at);
        gesture.pull = Math.hypot(pull.dx, pull.dy);
        submit({ type: "aim", ...pull });
      }
    };
    return {
      down: (id, point) => {
        const now = latest.current;
        const striker = now.view.striker;
        if (active !== null || !now.live || striker === null) return;
        const at = toBoard(point);
        if (nearStriker(striker, at)) {
          const stage = now.view.stage;
          active = {
            id,
            mode: stage === "slide" ? "undecided" : "pull",
            start: at,
            striker,
            pull: 0,
          };
          if (stage !== "slide") submit({ type: "aim", dx: 0, dy: 0 });
        } else if (now.view.stage === "slide" && onSlideTrack(at)) {
          active = { id, mode: "slide", start: at, striker, pull: 0 };
          follow(active, at);
        }
      },
      move: (id, point) => {
        if (!active || id !== active.id) return;
        const at = toBoard(point);
        if (active.mode === "undecided") {
          const dx = at.x - active.start.x;
          const dy = at.y - active.start.y;
          if (Math.hypot(dx, dy) < DECIDE) return;
          // A sideways drag of the striker slides it; any other drag starts the pull.
          active.mode = Math.abs(dx) > Math.abs(dy) * 1.5 ? "slide" : "pull";
        }
        follow(active, at);
      },
      up: (id) => {
        if (!active || id !== active.id) return;
        const gesture = active;
        active = null;
        if (gesture.mode !== "pull") return;
        submit({ type: "release" });
        if (gesture.pull < PULL_MIN) tell(text.pullFurther);
      },
      cancel: (id) => {
        if (!active || id !== active.id) return;
        const gesture = active;
        active = null;
        if (gesture.mode === "pull") submit({ type: "cancel" });
      },
    };
  }, [isBot, submit]);
  useSeatSink(sink);

  // Sounds and sparks: the strike, a piece dropping into a pocket, a collision. One seat voices
  // each event (the one that struck, or the player's seat against the bot) so nothing sounds twice.
  const seen = useRef({ stage: view.stage, ...snapshot(view), bumpAt: -BUMP_GAP });
  useEffect(() => {
    const was = seen.current;
    const now = latest.current;
    const next = { stage: view.stage, ...snapshot(view), bumpAt: was.bumpAt };
    seen.current = next;
    if (now.isBot || (now.mode !== "bot" && view.turn !== now.seat)) return;
    const frame = boxOf(box.current, now.size);
    const origin = originOf(box.current);
    const at = (p: Point) => ({ seat: now.seat, ...boardToSeat(frame, origin, p) });
    if (was.stage === "aim" && view.stage === "roll" && view.striker) {
      now.feel.emit("tap", at(view.striker));
    }
    for (const piece of view.pieces) {
      if (piece.down && was.down.get(piece.id) === false) {
        now.feel.emit(piece.kind === "queen" || piece.own ? "score" : "hit", at(piece));
        return;
      }
    }
    if (was.stage === "roll" && view.stage === "beat" && view.last?.foul) {
      now.feel.emit("miss");
      return;
    }
    if (view.stage !== "roll" || view.tick - was.bumpAt < BUMP_GAP) return;
    for (const piece of onBoard(view.pieces)) {
      const before = was.speed.get(piece.id);
      if (before && Math.hypot(piece.vx - before.vx, piece.vy - before.vy) > BUMP) {
        next.bumpAt = view.tick;
        now.feel.emit("tap", at(piece));
        return;
      }
    }
  }, [view]);
  const rival = seat === "p1" ? "p2" : "p1";
  const rivalLabel = sideName(mode, rival);
  const myName = sideName(mode, seat);
  const status = useHudText(statusText(view, playing, isBot, rivalLabel, hint, myName));
  const striker = view.striker;
  const dim = aiming && !view.yourTurn;
  const total = view.stage === "slide" ? SLIDE_TICKS : AIM_TICKS;
  const clock = playing && view.yourTurn && aiming ? Math.max(0, 1 - view.stageAge / total) : 0;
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
      class={`cr-seat cr-seat--${seat}${live ? " cr-seat--live" : ""}${view.stage === "over" ? " cr-seat--over" : ""}`}
      data-testid={`carrom-${seat}`}
      data-phase={phase}
      data-stage={view.stage}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <div class="cr-head">
        <p class="duo-hud duo-hud--inline cr-status" data-testid={`status-${seat}`} role="status">
          {status}
        </p>
        <div
          class="cr-clock"
          aria-hidden="true"
          data-testid={`clock-${seat}`}
          data-fill={clock.toFixed(2)}
        >
          <i class="cr-clock__fill" style={{ width: `${clock * 100}%` }} />
        </div>
      </div>
      <div class="cr-box" ref={box}>
        <svg
          class="cr-svg"
          viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={fill(text.board, {
            name: myName,
            left: view.left[seat],
            total: PUCKS_PER_SEAT,
          })}
        >
          <Board seat={seat} />
          {onBoard(view.pieces).map((piece) => (
            <Piece key={piece.id} piece={piece} tone={piece.own ? seat : rival} />
          ))}
          {striker ? (
            <Slider
              x={striker.x}
              tone={view.turn}
              live={live && view.stage === "slide"}
              dim={dim}
            />
          ) : null}
          {striker ? (
            <Striker
              striker={striker}
              tone={view.turn}
              live={live}
              dim={dim}
              pulse={!reducedMotion}
            />
          ) : null}
          {view.held && striker ? <Band held={view.held} striker={striker} /> : null}
          <Counter
            x={-16}
            y={22}
            tone={rival}
            label={rivalLabel}
            value={view.left[rival]}
            note={text.toPot}
            id={`left-${rival}-${seat}`}
          />
          <Counter
            x={-16}
            y={78}
            tone={seat}
            label={myName}
            value={view.left[seat]}
            note={text.toPot}
            id={`left-${seat}-${seat}`}
          />
          <QueenBadge x={116} y={50} status={view.queen.status} tone={view.queen.by} />
          <text
            x="116"
            y="78"
            text-anchor="middle"
            class="cr-strikes"
            data-testid={`strikes-${seat}`}
            data-strikes={view.strikeNo}
          >
            {Math.min(view.strikeNo + (view.stage === "over" ? 0 : 1), limit)}/{limit}
          </text>
        </svg>
      </div>
    </div>
  );
}
