import {
  type GestureSink,
  type MatchMode,
  otherSeat,
  type Point,
} from "@web-games/two-player-core";
import {
  BALLS_PER_TURN,
  CUPS_PER_SEAT,
  type Cup,
  type CupAction,
  type CupView,
  isSwipe,
  type Toss,
} from "@web-games/two-player-core/games/11-cup-toss";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { BallArt, CupArt, LandingMark, SplashBurst, TableArt } from "./art";
import {
  ARRIVE_TICKS,
  BALL_REST,
  canStartAt,
  finalPoint,
  flightProgress,
  tableLayout,
  tookCup,
  toPixels,
} from "./geometry";
import { createSwipeSink } from "./swipe";
import "./cupToss.css";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { text } from "./messages";

/** How long a "try again" note stays, and how long the splash burst lasts, in steps. */
const HINT_TICKS = 100;
const SPLASH_TICKS = 18;

const label = (props: SeatProps<CupView, CupAction>, hinted: boolean): string => {
  const { view, phase, isBot, seat, mode } = props;
  if (view.winner !== null) {
    if (view.winner === "draw") return text.allSquare;
    return view.winner === seat ? text.cleared : text.outTossed;
  }
  if (phase === "countdown") return text.getReady;
  if (isBot) return view.yourTurn ? text.botThrowing : text.botWaits;
  if (!view.yourTurn)
    return view.phase === "flight"
      ? text.inAir
      : fill(seatText.throwing, { name: opponentName(mode, seat) });
  if (hinted) return text.swipeMore;
  const ball = BALLS_PER_TURN - view.ballsLeft + 1;
  return view.sudden > 0 ? text.tieBreak : fill(text.ball, { n: ball, total: BALLS_PER_TURN });
};

/** What the strip says about the last ball, whoever threw it, once it has landed. */
const resultNote = (view: CupView, landed: boolean, mode: MatchMode): string => {
  const toss = view.last;
  if (!toss || !landed) return "";
  return fill(text.resultBy, {
    name: sideName(mode, toss.seat),
    result: text.results[toss.kind],
  });
};

/** Balls this seat still holds to throw in its turn, the one in the air not counted. */
const ballsInHand = (view: CupView, seat: CupView["you"]): number => {
  if (view.thrower !== seat) return 0;
  if (view.phase === "aim") return view.ballsLeft;
  return view.phase === "flight" ? Math.max(0, view.ballsLeft - 1) : 0;
};

interface Flight {
  readonly toss: Toss;
  readonly start: number;
}

/** One seat of Cup Toss: this seat's own table upright, six cups at the far end and a ball under the thumb. */
export function CupSeat(props: SeatProps<CupView, CupAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => tableLayout(size), [size]);
  const rival = otherSeat(seat);
  const live = phase === "playing" && view.yourTurn && !isBot;

  const [trail, setTrail] = useState<readonly Point[]>([]);
  const [hintAt, setHintAt] = useState<number | null>(null);
  useEffect(() => {
    if (props.online && phase !== "playing") setHintAt(null);
  }, [props.online, phase]);
  const latest = useRef({ live, size, tick: view.tick, layout });
  latest.current = { live, size, tick: view.tick, layout };

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : createSwipeSink({
            canStart: (point) => latest.current.live && canStartAt(latest.current.size, point),
            onTrail: setTrail,
            onSwipe: (swipe) => {
              const action: CupAction = { type: "swipe", ...swipe };
              const now = latest.current;
              if (!now.live) return;
              if (isSwipe(action) && submit(action)) {
                const rest = toPixels(now.layout, BALL_REST.x, BALL_REST.y);
                feel.emit("tap", { seat, ...rest });
              } else {
                setHintAt(now.tick);
              }
            },
          }),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // A ball in the air: remembered from the step it left, so it can fly to its mark.
  const flight = useRef<Flight | null>(null);
  if (view.phase === "flight" && view.last && flight.current?.toss !== view.last) {
    flight.current = { toss: view.last, start: view.tick };
  }
  const current = view.phase === "flight" ? flight.current : null;
  const ownFlight = current !== null && current.toss.seat === seat && current.toss.kind !== "lost";
  const progress = ownFlight ? flightProgress(view.tick, current.start, reducedMotion) : 1;
  const airborne = ownFlight && progress < 1;
  const landed = current ? flightProgress(view.tick, current.start, reducedMotion) >= 1 : true;

  // The cup a ball takes stays standing until the ball arrives.
  const rack = useRef<readonly Cup[]>(view.cups[seat]);
  if (!airborne) rack.current = view.cups[seat];
  const cups = airborne ? rack.current : view.cups[seat];

  // One sound and spark per ball, when it lands: from the thrower's seat, or the human's seat for the bot's ball.
  const landedFor = useRef<Toss | null>(null);
  useEffect(() => {
    const now = flight.current;
    if (!now || landedFor.current === now.toss || isBot) return;
    if (!reducedMotion && view.tick - now.start < ARRIVE_TICKS) return;
    landedFor.current = now.toss;
    const mine = now.toss.seat === seat;
    if (!mine && mode !== "bot") return;
    const event = tookCup(now.toss) ? "score" : now.toss.kind === "rim-out" ? "hit" : "miss";
    const at =
      mine && now.toss.kind !== "lost"
        ? { seat, ...toPixels(layout, now.toss.x, now.toss.y) }
        : undefined;
    feel.emit(event, at);
  }, [view.tick, feel, seat, mode, isBot, reducedMotion, layout]);

  const hinted = hintAt !== null && view.tick - hintAt < HINT_TICKS;
  const toss = view.last;
  const mark = toss && toss.seat === seat && toss.kind !== "lost" && !airborne ? toss : null;
  const result = view.winner === null ? "none" : view.winner === seat ? "won" : "lost";
  const rest = toPixels(layout, BALL_REST.x, BALL_REST.y);
  const ballsToShow = ballsInHand(view, seat);
  const splashAge = current && ownFlight ? view.tick - current.start - ARRIVE_TICKS : -1;

  let ball: { x: number; y: number; lift: number; fade: number } | null = null;
  if (ownFlight && current) {
    const end = toPixels(layout, current.toss.x, current.toss.y);
    const settled = toPixels(layout, finalPoint(current.toss).x, finalPoint(current.toss).y);
    const to = airborne ? end : settled;
    const along = airborne ? progress : 1;
    ball = {
      x: rest.x + (to.x - rest.x) * along,
      y: rest.y + (to.y - rest.y) * along,
      lift: airborne ? Math.sin(Math.PI * progress) : 0,
      fade: tookCup(current.toss) && !airborne ? 0 : airborne ? 1 : 0.5,
    };
  } else if (!(view.phase === "flight" && view.thrower === seat)) {
    ball = { ...rest, lift: 0, fade: view.winner === null ? 1 : 0.4 };
  }

  return (
    <div
      class={`ct-seat ct-seat--${seat}${live ? " ct-seat--live" : ""}`}
      data-testid={`cup-seat-${seat}`}
      data-phase={phase}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="ct-svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.table, {
          own: view.cupsLeft[seat],
          name: opponentName(mode, seat),
          rival: view.cupsLeft[rival],
        })}
      >
        <TableArt layout={layout} />
        <g data-testid={`cup-rack-${seat}`} data-count={cups.length}>
          {cups.map((cup) => {
            const at = toPixels(layout, cup.x, cup.y);
            return (
              <CupArt
                key={cup.id}
                testid={`cup-${seat}-${cup.id}`}
                cx={at.x}
                cy={at.y}
                scale={layout.scale}
              />
            );
          })}
        </g>
        {mark ? (
          <LandingMark
            cx={toPixels(layout, mark.x, mark.y).x}
            cy={toPixels(layout, mark.x, mark.y).y}
            hit={tookCup(mark)}
          />
        ) : null}
        {ball ? (
          <BallArt
            testid={`cup-ball-${seat}`}
            cx={ball.x}
            cy={ball.y}
            scale={layout.scale}
            lift={ball.lift}
            fade={ball.fade}
          />
        ) : null}
        {!reducedMotion &&
        current &&
        ownFlight &&
        tookCup(current.toss) &&
        splashAge >= 0 &&
        splashAge < SPLASH_TICKS ? (
          <SplashBurst
            cx={toPixels(layout, current.toss.x, current.toss.y).x}
            cy={toPixels(layout, current.toss.x, current.toss.y).y}
            age={splashAge}
          />
        ) : null}
        {trail.length > 1 ? (
          <polyline
            data-testid={`cup-ghost-${seat}`}
            class="ct-ghost"
            points={trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
          />
        ) : null}
      </svg>
      <GameScore
        label={text.cups}
        value={view.cupsLeft[seat]}
        of={CUPS_PER_SEAT}
        data-testid={`cup-left-${seat}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.cupsLeft[rival]}
        of={CUPS_PER_SEAT}
      />
      <TurnPrompt data-testid={`cup-result-${seat}`}>{resultNote(view, landed, mode)}</TurnPrompt>
      {/* How-to leaves; "who is throwing" stays, in the empty band past the table. */}
      <GameHint class={view.yourTurn ? "" : "duo-hud--keep"} data-testid={`cup-label-${seat}`}>
        {label(props, hinted)}
      </GameHint>
      <p class="ct-balls" data-testid={`cup-balls-${seat}`} data-count={ballsToShow}>
        {Array.from({ length: BALLS_PER_TURN }, (_, i) => (
          <span
            // Two ball slots, so the slot number is their identity.
            key={i}
            class={i < ballsToShow ? "ct-balls__dot ct-balls__dot--ready" : "ct-balls__dot"}
          />
        ))}
      </p>
    </div>
  );
}
