import type { GestureSink } from "@web-games/two-player-core";
import {
  COMMIT_TICKS,
  GOALS_TO_WIN,
  type SpotAction,
  type SpotView,
  STEPS_PER_SECOND,
  type Zone,
} from "@web-games/two-player-core/games/38-spot-kicks";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { opponentName, otherSeat, subjectName } from "../../shell/seats";
import { Ball, Figure, Goal, GoalBurst, Pitch, SaveCross, SPOT } from "./art";
import { flightOf, pitchLayout, revealFor, sinceLanding, zonePoint } from "./geometry";
import { zoneOfSwipe } from "./swipe";
import "./spotKicks.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const ZONES: readonly Zone[] = ["L", "C", "R"];
const HISTORY_SHOWN = 10;

const actionFor = (view: SpotView, zone: Zone): SpotAction =>
  view.role === "kicker" ? { type: "kick", zone } : { type: "dive", zone };

const label = (props: SeatProps<SpotView, SpotAction>): string => {
  const { view, phase, isBot, seat } = props;
  if (view.winner === "draw") return text.level;
  if (view.winner !== null) return view.winner === seat ? text.won : text.beaten;
  if (phase === "countdown") return text.getReady;
  if (view.phase === "reveal") return "...";
  if (view.phase === "result") {
    const result = view.current?.result;
    return result === "goal" ? text.goal : result === "saved" ? text.saved : text.missed;
  }
  if (isBot) return text.botPicks;
  if (view.mine !== null) return text.locked;
  if (view.replay) return text.nobody;
  return view.role === "kicker" ? text.swipeShoot : text.swipeDive;
};

/** One seat of Spot Kicks: the goal upright, this seat's role, a swipe to pick a zone, and the kick history. */
export function SpotSeat(props: SeatProps<SpotView, SpotAction>) {
  const { seat, view, mode, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => pitchLayout(size), [size]);
  const rival = seat === "p1" ? "p2" : "p1";
  const [preview, setPreview] = useState<Zone | null>(null);

  const latest = useRef({ view, layout });
  latest.current = { view, layout };
  const lock = useCallback(
    (zone: Zone): void => {
      const { view: current, layout: field } = latest.current;
      if (!submit(actionFor(current, zone))) return;
      const at = zonePoint(field, zone);
      feel.emit("tap", { seat, x: at.x, y: at.y });
    },
    [submit, feel, seat],
  );

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    // One finger per seat: the swipe of the first finger down is the pick.
    let active: { id: number; from: { x: number; y: number }; at: number } | null = null;
    const open = (): boolean =>
      latest.current.view.phase === "commit" && latest.current.view.mine === null;
    return {
      down(id, point, time) {
        if (active === null) active = { id, from: point, at: time };
      },
      move(id, point, time) {
        if (active?.id !== id || !open()) return;
        const zone = zoneOfSwipe(active.from, point, time - active.at);
        setPreview((old) => (old === zone ? old : zone));
      },
      up(id, point, time) {
        if (active?.id !== id) return;
        const zone = zoneOfSwipe(active.from, point, time - active.at);
        active = null;
        setPreview(null);
        if (zone !== null) lock(zone);
      },
      cancel(id) {
        if (active?.id !== id) return;
        active = null;
        setPreview(null);
      },
    };
  }, [isBot, lock]);
  useSeatSink(sink);

  const plan = revealFor(view);
  const flight = flightOf(view, reducedMotion);
  const current = view.current;
  const result = current?.result ?? null;

  // The shot's result is felt once, when the ball reaches the goal.
  const felt = useRef<number | null>(null);
  useEffect(() => {
    if (!current || flight.ball < 1 || felt.current === current.n) return;
    felt.current = current.n;
    const aimed = plan?.shot
      ? zonePoint(layout, plan.shot)
      : { x: layout.spot.x, y: layout.goal.y };
    const mine = view.role === "kicker" ? result === "goal" : result === "saved";
    feel.emit(mine ? "score" : "miss", { seat, x: aimed.x, y: aimed.y });
  }, [current, flight.ball, plan, layout, view.role, result, feel, seat]);

  const kickerSeat = view.kicker;
  const keeperSeat = kickerSeat === "p1" ? "p2" : "p1";
  const target = plan?.shot
    ? zonePoint(layout, plan.shot)
    : { x: layout.spot.x + 70, y: layout.goal.y - 16 };
  const ball = {
    x: layout.spot.x + (target.x - layout.spot.x) * flight.ball,
    y: layout.spot.y + (target.y - layout.spot.y) * flight.ball,
  };
  const keeperHome = {
    x: layout.goal.x + layout.goal.w / 2,
    y: layout.goal.y + layout.goal.h * 0.7,
  };
  const diveTo = plan?.dive ? zonePoint(layout, plan.dive) : keeperHome;
  const keeper = {
    x: keeperHome.x + (diveTo.x - keeperHome.x) * flight.dive,
    y: keeperHome.y + (diveTo.y + 8 - keeperHome.y) * flight.dive,
    tilt: plan?.dive ? (plan.dive === "L" ? -62 : plan.dive === "R" ? 62 : 0) * flight.dive : 0,
  };
  const aimed = view.mine ?? preview;
  const commit = view.phase === "commit";
  const state =
    view.winner === null
      ? "open"
      : view.winner === seat
        ? "won"
        : view.winner === "draw"
          ? "draw"
          : "lost";
  const timeLeft = Math.max(0, COMMIT_TICKS - view.elapsed);
  const history = view.history.slice(-HISTORY_SHOWN);
  const landed = flight.ball >= 1;

  return (
    <div
      class={`spot spot--${seat} spot--${state}`}
      data-testid={`spot-${seat}`}
      data-state={state}
      data-phase={view.phase}
      data-role={view.role}
      data-locked={view.mine ?? "none"}
      data-rival-locked={view.locked[rival] ? "true" : "false"}
      data-kick={view.kickIndex}
    >
      <svg
        class="spot__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(view.role === "kicker" ? text.kicking : text.keeping, {
          n: view.kickIndex + 1,
          own: view.goals[seat],
          rival: view.goals[rival],
        })}
      >
        <Pitch layout={layout} />
        <Goal
          layout={layout}
          highlight={aimed}
          colour={SPOT.seat[seat]}
          locked={view.mine !== null}
        />
        <g
          data-testid={`keeper-${seat}`}
          data-dive={plan?.dive ?? "none"}
          transform={`translate(${keeper.x.toFixed(1)} ${keeper.y.toFixed(1)}) rotate(${keeper.tilt.toFixed(1)})`}
        >
          <Figure colour={SPOT.seat[keeperSeat]} arms={flight.dive > 0.3 ? "wide" : "down"} />
        </g>
        <g transform={`translate(${layout.spot.x - 40} ${layout.spot.y + 10})`}>
          <Figure colour={SPOT.seat[kickerSeat]} arms="down" />
        </g>
        <g
          data-testid={`ball-${seat}`}
          data-zone={plan?.shot ?? "none"}
          data-flight={flight.ball.toFixed(2)}
          transform={`translate(${ball.x.toFixed(1)} ${ball.y.toFixed(1)})`}
        >
          <Ball r={landed ? 9 : 11} />
        </g>
        {landed && result === "saved" ? <SaveCross x={target.x} y={target.y} /> : null}
        {landed && result === "goal" && !reducedMotion ? (
          <GoalBurst x={target.x} y={target.y} age={sinceLanding(view)} />
        ) : null}
        {commit ? (
          <g data-testid={`timer-${seat}`} data-left={timeLeft}>
            <rect
              x={24}
              y={layout.goal.y - 9}
              width={size.width - 48}
              height={5}
              rx={2.5}
              fill="#23264A"
            />
            <rect
              x={24}
              y={layout.goal.y - 9}
              width={((size.width - 48) * timeLeft) / COMMIT_TICKS}
              height={5}
              rx={2.5}
              fill={timeLeft < STEPS_PER_SECOND ? SPOT.saved : SPOT.patch}
            />
          </g>
        ) : null}
        <g data-testid={`spot-history-${seat}`}>
          {history.map((kick, i) => (
            <circle
              key={kick.n}
              data-testid={`spot-history-${seat}-${kick.n}`}
              data-result={kick.result}
              cx={size.width / 2 + (i - (history.length - 1) / 2) * 22}
              cy={layout.historyY}
              r={8}
              fill={
                kick.result === "goal"
                  ? SPOT.goal
                  : kick.result === "saved"
                    ? SPOT.saved
                    : SPOT.miss
              }
              stroke={SPOT.seat[kick.kicker]}
              stroke-width={3}
            />
          ))}
        </g>
      </svg>
      <GameScore
        label={text.goals}
        value={view.goals[seat]}
        of={GOALS_TO_WIN}
        data-testid={`spot-score-${seat}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.goals[rival]}
        data-testid={`spot-rival-${seat}`}
      />
      <TurnPrompt data-testid={`spot-label-${seat}`}>{label(props)}</TurnPrompt>
      <GameHint data-testid={`spot-status-${seat}`}>
        {commit
          ? view.locked[rival]
            ? fill(text.hasLocked, { name: subjectName(mode, otherSeat(seat)) })
            : fill(text.choosing, { name: subjectName(mode, otherSeat(seat)) })
          : fill(view.role === "kicker" ? text.kickKicker : text.kickKeeper, {
              n: view.kickIndex + 1,
            })}
      </GameHint>
      {isBot || !commit || view.mine !== null ? null : (
        <div class="sr-only">
          {ZONES.map((zone) => (
            <button key={zone} type="button" onClick={() => lock(zone)}>
              {(view.role === "kicker" ? text.shoot : text.dive)[zone]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
