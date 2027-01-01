import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  AIM_TICKS,
  type BambooAction,
  type BambooView,
  CANE_COUNT,
  THROW_CAP,
} from "@web-games/two-player-core/games/44-bamboo-slice";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { Cane, Falling, Floor, Flown, Ghost, Star, Stump } from "./Art";
import {
  boxOf,
  caneMiddle,
  fieldToSeat,
  GRAB_RADIUS,
  originOf,
  restOf,
  rowY,
  seatToField,
  VB,
} from "./geometry";
import { statusText } from "./status";
import { readSwipe, type Sample } from "./swipe";
import "./bamboo.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const HINT_MS = 1600;
const TRAIL_MAX = 60;

const rows = (view: BambooView) =>
  [
    { kind: "rival" as const, standing: view.targets },
    { kind: "own" as const, standing: view.own },
  ] as const;

/**
 * One seat of Bamboo Slice: its own canes along the near edge, the rival's along the far edge,
 * and the star on its rest circle. The seat to throw presses on the star and swipes up; a bow in
 * the swipe bends the star. One finger per seat; the shell turns the top copy.
 */
export function BambooSeat({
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
}: SeatProps<BambooView, BambooAction>) {
  const playing = phase === "playing";
  const live = playing && view.yourTurn && view.stage === "aim" && !isBot;
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef({ live, size, feel, seat, isBot, mode });
  latest.current = { live, size, feel, seat, isBot, mode };
  const [trail, setTrail] = useState<readonly Point[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showHint = (text: string): void => {
    setHint(text);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(null), HINT_MS);
  };
  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const toField = (point: Point): Point => {
    const now = latest.current;
    return seatToField(boxOf(box.current, now.size), originOf(box.current), point);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: toField and showHint only read refs and set state
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let active: number | null = null;
    let samples: Sample[] = [];
    const reset = (): void => {
      active = null;
      samples = [];
      setTrail([]);
    };
    return {
      down: (id, point, time) => {
        if (active !== null || !latest.current.live) return;
        const at = toField(point);
        const rest = restOf(true);
        if (Math.hypot(at.x - rest.x, at.y - rest.y) > GRAB_RADIUS) return;
        active = id;
        samples = [{ ...point, t: time }];
        setTrail([at]);
      },
      move: (id, point, time) => {
        if (id !== active) return;
        samples.push({ ...point, t: time });
        setTrail((now) => [...now.slice(-(TRAIL_MAX - 1)), toField(point)]);
      },
      up: (id, point, time) => {
        if (id !== active) return;
        const done = [...samples, { ...point, t: time }];
        const read = readSwipe(done);
        const was = latest.current;
        reset();
        if (!was.live) return;
        if (!read || !submit({ type: "swipe", ...read })) {
          showHint(text.swipeMore);
        } else {
          was.feel.emit("tap", { seat: was.seat, ...point });
        }
      },
      cancel: (id) => {
        if (id === active) reset();
      },
    };
  }, [isBot, submit]);
  useSeatSink(sink);

  // A landed throw gets one sound and a spark on the canes it cut, from the throwing seat's view
  // (or the player's seat when the bot threw), so a throw never sounds twice.
  const shown = useRef(view.throwNo);
  useEffect(() => {
    const before = shown.current;
    shown.current = view.throwNo;
    const last = view.last;
    if (!last || view.throwNo <= before) return;
    const now = latest.current;
    if (now.isBot || (!last.byYou && now.mode !== "bot")) return;
    const first = last.cut[0];
    if (first === undefined) {
      now.feel.emit("miss", { seat: now.seat, x: now.size.width / 2, y: now.size.height / 2 });
      return;
    }
    const row = last.byYou ? "rival" : "own";
    const at = fieldToSeat(boxOf(box.current, now.size), originOf(box.current), {
      x: caneMiddle(first),
      y: rowY(row),
    });
    now.feel.emit("hit", { seat: now.seat, ...at });
  }, [view.throwNo, view.last]);

  const flying = view.stage === "flight";
  const resting = restOf(view.yourTurn);
  const star = flying ? view.star : resting;
  const spin = flying ? view.stageAge * 22 : 0;
  const last = view.last;
  const cutRow = last?.byYou ? "rival" : "own";
  const falling = view.stage === "return" && last ? last.cut : [];
  const rivalLabel = opponentName(mode, seat);
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const status = statusText(view, playing, isBot, hint, mode);
  const result = view.draw
    ? "draw"
    : view.winner === null
      ? "none"
      : view.winner === view.you
        ? "won"
        : "lost";
  const clock =
    live || (playing && view.yourTurn && view.stage === "aim") ? 1 - view.stageAge / AIM_TICKS : 0;
  return (
    <div
      data-online={online === true || undefined}
      class={`bs-seat bs-seat--${seat}${live ? " bs-seat--live" : ""}${view.stage === "over" ? " bs-seat--over" : ""}`}
      data-testid={`bamboo-${seat}`}
      data-phase={phase}
      data-stage={view.stage}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <div class="bs-head">
        <TurnPrompt class="duo-hud--inline" data-testid={`status-${seat}`}>
          {status}
        </TurnPrompt>
        <div class="bs-counts">
          <span
            class={`bs-count bs-count--${seat}`}
            data-testid={`left-own-${seat}`}
            data-left={view.left[seat]}
          >
            <i class="bs-count__dot" />
            {fill(online === true ? text.canesSlash : text.canesOf, {
              name: sideName(mode, seat),
              left: view.left[seat],
              total: CANE_COUNT,
            })}
          </span>
          <span data-testid={`throws-${seat}`}>
            {fill(online === true ? text.throwSlash : text.throwOf, {
              n: Math.min(
                view.throws[seat] +
                  (view.yourTurn && (view.stage === "aim" || view.stage === "flight") ? 1 : 0),
                THROW_CAP,
              ),
              total: THROW_CAP,
            })}
          </span>
          <span
            class={`bs-count bs-count--${rivalSeat}`}
            data-testid={`left-rival-${seat}`}
            data-left={view.left[rivalSeat]}
          >
            <i class="bs-count__dot" />
            {fill(online === true ? text.canesSlash : text.canesOf, {
              name: rivalLabel,
              left: view.left[rivalSeat],
              total: CANE_COUNT,
            })}
          </span>
        </div>
        <div
          class="bs-clock"
          aria-hidden="true"
          data-testid={`clock-${seat}`}
          data-fill={clock.toFixed(2)}
        >
          <i class="bs-clock__fill" style={{ width: `${Math.max(0, clock) * 100}%` }} />
        </div>
      </div>
      <div class="bs-field-box" ref={box}>
        <svg
          class="bs-svg"
          viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={fill(text.field, {
            own: view.left[seat],
            rival: view.left[rivalSeat],
            name: rivalLabel,
          })}
        >
          <Floor />
          {rows(view).map(({ kind, standing }) =>
            standing.map((up, i) => {
              const owner = kind === "own" ? seat : rivalSeat;
              return up ? (
                <Cane key={`${kind}-${i}`} index={i} row={kind} seat={owner} />
              ) : (
                <Stump key={`${kind}-${i}`} index={i} row={kind} seat={owner} />
              );
            }),
          )}
          {falling.map((i) => (
            <Falling
              key={`fall-${view.throwNo}-${i}`}
              index={i}
              row={cutRow}
              seat={cutRow === "own" ? seat : rivalSeat}
              still={reducedMotion}
            />
          ))}
          {view.stage === "return" && last ? <Flown path={last.path} /> : null}
          {view.stage === "over" ? null : (
            <Star
              at={star}
              angle={spin}
              idle={!flying && !reducedMotion}
              live={live && !reducedMotion}
            />
          )}
          {live ? <Ghost trail={trail} /> : null}
        </svg>
      </div>
    </div>
  );
}
