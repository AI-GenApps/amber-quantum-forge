import {
  type GestureSink,
  type MatchMode,
  otherSeat,
  type Point,
} from "@web-games/two-player-core";
import {
  BAGS_PER_SEAT,
  type BagAction,
  type BagView,
  isSwipe,
  type Toss,
  WIN_TOTAL,
} from "@web-games/two-player-core/games/60-bag-toss";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { opponentName, sideName, sideText } from "../../shell/seats";
import { createSwipeSink } from "../11-cup-toss/swipe";
import { playText } from "../messages/play";
import { BagArt, BagStack, BoardArt, Puff } from "./art";
import {
  ARRIVE_TICKS,
  boardLayout,
  canStartAt,
  flightProgress,
  inSeatFrame,
  missed,
  originFor,
  toPixels,
} from "./geometry";
import { text } from "./messages";
import "./bagToss.css";

const HINT_TICKS = 100;
const PUFF_TICKS = 16;

const label = (props: SeatProps<BagView, BagAction>, hinted: boolean): string => {
  const { view, phase, isBot, seat, mode } = props;
  if (view.winner !== null) {
    if (view.winner === "draw") return text.allSquare;
    return view.winner === seat ? text.boardMaster : text.outTossed;
  }
  if (phase === "countdown") return playText.getReady;
  if (view.phase === "tally") return fill(text.roundDone, { n: view.round });
  if (isBot) return view.yourTurn ? text.botThrowing : text.botWaits;
  if (!view.yourTurn)
    return view.phase === "slide"
      ? text.moving
      : fill(seatText.throwing, { name: opponentName(mode, seat) });
  return hinted ? text.swipeLonger : text.swipe;
};

/** The round tally in words, from this seat's side. */
const tallyText = (view: BagView, mode: MatchMode): string => {
  const tally = view.lastRound;
  if (!tally) return "";
  const rival = otherSeat(view.you);
  const mine = tally.net[view.you];
  const theirs = tally.net[rival];
  const me = sideName(mode, view.you);
  const them = sideName(mode, rival);
  const verdict =
    mine > 0
      ? sideText(
          mode,
          view.you,
          fill(text.toYou, { points: mine }),
          fill(text.to, { points: mine, name: "{name}" }),
        )
      : theirs > 0
        ? sideText(
            mode,
            rival,
            fill(text.toYou, { points: theirs }),
            fill(text.to, { points: theirs, name: "{name}" }),
          )
        : text.noScore;
  return fill(text.tally, {
    n: tally.round,
    me,
    mine: tally.gross[view.you],
    them,
    theirs: tally.gross[rival],
    verdict,
  });
};

interface Flight {
  readonly toss: Toss;
  readonly start: number;
  /** The bag that flew, when it reached the board. */
  readonly bag: number | null;
}

/** One seat of Bag Toss: the shared board drawn upright from this seat's end, bags in two colours. */
export function BagSeat(props: SeatProps<BagView, BagAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => boardLayout(size), [size]);
  const rival = otherSeat(seat);
  const live = phase === "playing" && view.yourTurn && !isBot;

  const [trail, setTrail] = useState<readonly Point[]>([]);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const latest = useRef({ live, size, tick: view.tick });
  latest.current = { live, size, tick: view.tick };

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : createSwipeSink({
            canStart: (point) => latest.current.live && canStartAt(latest.current.size, point),
            onTrail: setTrail,
            onSwipe: (swipe) => {
              const action: BagAction = { type: "swipe", ...swipe };
              const now = latest.current;
              if (!now.live) return;
              if (isSwipe(action) && submit(action))
                feel.emit("tap", { seat, ...toPixels(layout, 0, 80) });
              else setHintAt(now.tick);
            },
          }),
    [isBot, submit, feel, seat, layout],
  );
  useSeatSink(sink);

  // The throw in the air: remembered from the step it left, so the bag can fly to the board.
  const flight = useRef<Flight | null>(null);
  if (view.phase === "slide" && view.last && flight.current?.toss !== view.last) {
    const newest = view.bags.reduce((id, bag) => Math.max(id, bag.id), 0);
    const reached = view.last.result === "board" || view.last.result === "hole";
    flight.current = { toss: view.last, start: view.tick, bag: reached ? newest : null };
  }
  const current = view.phase === "slide" ? flight.current : null;
  const progress = current ? flightProgress(view.tick, current.start, reducedMotion) : 1;
  const airborne = current !== null && progress < 1;

  const holes = view.bags.filter(
    (bag) => bag.hole && !(airborne && bag.id === current?.bag),
  ).length;
  const holesSeen = useRef(holes);
  useEffect(() => {
    // The hole is shared, so one seat (seat 1, always a person) makes its sound and sparks.
    if (holes > holesSeen.current && seat === "p1") {
      const hole = toPixels(layout, 0, 0);
      feel.emit("score", { seat, ...hole });
    }
    holesSeen.current = holes;
  }, [holes, feel, seat, layout]);

  // One sound when a bag lands: from the thrower's seat, or the human's seat for the bot's bag.
  const landedFor = useRef<Toss | null>(null);
  useEffect(() => {
    const now = flight.current;
    if (!now || landedFor.current === now.toss || isBot) return;
    if (!reducedMotion && view.tick - now.start < ARRIVE_TICKS) return;
    landedFor.current = now.toss;
    if (now.toss.seat !== seat && mode !== "bot") return;
    if (now.toss.result === "hole") return;
    feel.emit(missed(now.toss.result) ? "miss" : "tap");
  }, [view.tick, feel, seat, mode, isBot, reducedMotion]);

  const hinted = hintAt !== null && view.tick - hintAt < HINT_TICKS;
  const hole = toPixels(layout, 0, 0);
  const result = view.winner === null ? "none" : view.winner === seat ? "won" : "lost";
  const toss = view.last;
  const landed = current ? progress >= 1 : true;
  const puffAge =
    current && current.toss.result === "hole" ? view.tick - current.start - ARRIVE_TICKS : -1;

  // A toss that never reaches the board flies to its spot and fades.
  let stray: { x: number; y: number; lift: number; fade: number } | null = null;
  if (current && current.bag === null && current.toss.x !== null && current.toss.y !== null) {
    const from = toPixels(
      layout,
      originFor(seat, current.toss.seat).x,
      originFor(seat, current.toss.seat).y,
    );
    const spot = inSeatFrame(seat, { x: current.toss.x, y: current.toss.y });
    const to = toPixels(layout, spot.x, spot.y);
    stray = {
      x: from.x + (to.x - from.x) * progress,
      y: from.y + (to.y - from.y) * progress,
      lift: Math.sin(Math.PI * progress),
      fade: progress < 1 ? 1 : Math.max(0, 1 - (view.tick - current.start - ARRIVE_TICKS) / 20),
    };
  }

  return (
    <div
      class={`bt-seat bt-seat--${seat}${live ? " bt-seat--live" : ""}`}
      data-testid={`bag-seat-${seat}`}
      data-phase={phase}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="bt-svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.board, {
          n: view.round,
          mine: view.totals[seat],
          theirs: view.totals[rival],
          name: opponentName(mode, seat),
          goal: WIN_TOTAL,
        })}
      >
        <BoardArt layout={layout} />
        <g data-testid={`bag-bags-${seat}`}>
          {view.bags.map((bag) => {
            const spot = inSeatFrame(seat, bag);
            const at = toPixels(layout, spot.x, spot.y);
            const flying = airborne && current?.bag === bag.id;
            const own = bag.seat === seat;
            if (flying && current) {
              const from = toPixels(
                layout,
                originFor(seat, current.toss.seat).x,
                originFor(seat, current.toss.seat).y,
              );
              return (
                <BagArt
                  key={bag.id}
                  testid={`bag-${seat}-${bag.id}`}
                  cx={from.x + (at.x - from.x) * progress}
                  cy={from.y + (at.y - from.y) * progress}
                  scale={layout.scale}
                  own={own}
                  lift={Math.sin(Math.PI * progress)}
                />
              );
            }
            return (
              <BagArt
                key={bag.id}
                testid={`bag-${seat}-${bag.id}`}
                cx={at.x + (bag.hole ? ((bag.id % 3) - 1) * 1.5 : 0)}
                cy={at.y}
                scale={layout.scale}
                own={own}
                hole={bag.hole}
                shrink={bag.hole ? 0.6 : 1}
                turn={((bag.id * 37) % 21) - 10}
              />
            );
          })}
        </g>
        {view.phase === "aim" && view.yourTurn && view.bagsLeft[seat] > 0 ? (
          <BagArt
            testid={`bag-ready-${seat}`}
            cx={toPixels(layout, originFor(seat, seat).x, originFor(seat, seat).y).x}
            cy={toPixels(layout, originFor(seat, seat).x, originFor(seat, seat).y).y}
            scale={layout.scale * 2.4}
            own
          />
        ) : null}
        {stray && toss ? (
          <BagArt
            testid={`bag-stray-${seat}`}
            cx={stray.x}
            cy={stray.y}
            scale={layout.scale}
            own={toss.seat === seat}
            lift={stray.lift}
            fade={stray.fade}
          />
        ) : null}
        {!reducedMotion && puffAge >= 0 && puffAge < PUFF_TICKS ? (
          <Puff cx={hole.x} cy={hole.y} age={puffAge} />
        ) : null}
        {trail.length > 1 ? (
          <polyline
            data-testid={`bag-ghost-${seat}`}
            class="bt-ghost"
            points={trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
          />
        ) : null}
        <BagStack
          testid={`bag-stack-${seat}`}
          left={view.bagsLeft[seat]}
          total={BAGS_PER_SEAT}
          own
          x={size.width - 14 - BAGS_PER_SEAT * 17}
          y={size.height - 58}
        />
        <BagStack
          testid={`bag-stack-rival-${seat}`}
          left={view.bagsLeft[rival]}
          total={BAGS_PER_SEAT}
          own={false}
          x={14}
          y={layout.stripHeight - 12}
        />
      </svg>
      <GameScore
        label={playText.points}
        value={view.totals[seat]}
        of={WIN_TOTAL}
        data-testid={`bag-total-${seat}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.totals[rival]}
        data-testid={`bag-rival-${seat}`}
      />
      <TurnPrompt data-testid={`bag-result-${seat}`}>
        {toss && landed && view.phase !== "tally" && view.phase !== "over"
          ? fill(text.toss, { name: sideName(mode, toss.seat), result: text.results[toss.result] })
          : ""}
      </TurnPrompt>
      <p class="bt-round" data-testid={`bag-round-${seat}`}>
        {fill(text.round, { n: view.round })}
      </p>
      {view.phase === "tally" && view.lastRound ? (
        <p class="bt-tally" data-testid={`bag-tally-${seat}`}>
          {tallyText(view, mode)}
        </p>
      ) : null}
      <GameHint class={view.yourTurn ? "" : "duo-hud--keep"} data-testid={`bag-label-${seat}`}>
        {label(props, hinted)}
      </GameHint>
    </div>
  );
}
