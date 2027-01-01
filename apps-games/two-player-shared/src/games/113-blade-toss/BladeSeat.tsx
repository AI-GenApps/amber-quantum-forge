import type { Seat } from "@web-games/two-player-core";
import {
  type BladeAction,
  type BladeMode,
  type BladeTossView,
  LENGTH,
  TARGET_POINTS,
  TIME_LIMIT,
} from "@web-games/two-player-core/games/113-blade-toss";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameScore, TurnPrompt } from "../../layout";
import { boardViewer, sideName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { Blade, Floor, Held, Target } from "./Art";
import { frameFor, handFraction, toField, toPixel, viewBoxOf } from "./frame";
import { text } from "./messages";
import { statusText } from "./status";
import { createBladeSink } from "./swipe";
import "./blade.css";

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** How far an empty hand is from its blade, 0 to 1, from the longest wait seen for this throw. */
const useReload = (mode: BladeMode, timer: number): number => {
  const peak = useRef(0);
  if (mode === "hand" || mode === "flight") {
    peak.current = 0;
    return 0;
  }
  peak.current = Math.max(peak.current, timer);
  return peak.current > 0 ? 1 - timer / peak.current : 0;
};

/** What the feel layer compares between two renders. */
const snapshot = (view: BladeTossView) => ({
  mine: view.me.blade.mode,
  theirs: view.rival.blade.mode,
  points: { ...view.points },
});

/**
 * One seat of Blade Toss: its half of the field upright, its own end at the bottom. A finger
 * anywhere in the half moves the hand (and its guard) to that x; a quick swipe up toward the
 * rival's end that lifts throws the blade along the swipe. One finger per seat.
 */
export function BladeSeat({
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
}: SeatProps<BladeTossView, BladeAction>) {
  const { width, height } = size;
  const frame = useMemo(
    () => frameFor({ width, height }, online === true),
    [width, height, online],
  );
  const playing = phase === "playing" && view.winner === null && !view.draw;
  const live = playing && !isBot;
  const latest = useRef({ frame, live, view });
  latest.current = { frame, live, view };
  const [ring, setRing] = useState(0);

  const sink = useMemo(
    () =>
      isBot
        ? null
        : createBladeSink({
            accepts: (point) =>
              online !== true || toField(latest.current.frame, point).y >= LENGTH / 2,
            fraction: (point) => handFraction(latest.current.frame, point),
            live: () => latest.current.live,
            ready: () => latest.current.view.ready,
            submit: (action) => submit(action),
            onRing: setRing,
          }),
    [isBot, submit, online],
  );
  useSeatSink(sink);

  // Sound, buzz and sparks for what happened between two renders; seat 1 reports for both seats.
  const seen = useRef(snapshot(view));
  useEffect(() => {
    const was = seen.current;
    seen.current = snapshot(view);
    if (seat !== "p1") return;
    const rival = rivalOf(seat);
    const at = (point: { x: number; y: number }) => ({ seat, ...toPixel(frame, point) });
    const gained = (owner: Seat): boolean => view.points[owner] > was.points[owner];
    const thrown = (before: BladeMode, after: BladeMode): boolean =>
      before === "hand" && after === "flight";
    if (thrown(was.mine, view.me.blade.mode)) feel.emit("tap", at(view.me.hand));
    if (thrown(was.theirs, view.rival.blade.mode)) feel.emit("tap", at(view.rival.hand));
    const landed = (
      before: BladeMode,
      blade: BladeTossView["me"]["blade"],
      owner: Seat,
    ): boolean => {
      if (before !== "flight" || blade.mode === "flight") return false;
      if (gained(owner)) feel.emit("score", at(blade.tip));
      else if (blade.mode === "dropped") feel.emit("hit", at(blade.tip));
      else feel.emit("miss");
      return true;
    };
    landed(was.mine, view.me.blade, seat);
    landed(was.theirs, view.rival.blade, rival);
  }, [view, seat, frame, feel]);

  const rival = rivalOf(seat);
  const rivalLabel = sideName(mode, rival);
  const status = statusText(view, phase === "playing", isBot, rivalLabel, sideName(mode, seat));
  const myReload = useReload(view.me.blade.mode, view.me.blade.timer);
  const theirReload = useReload(view.rival.blade.mode, view.rival.blade.timer);
  const result = view.draw
    ? "draw"
    : view.winner === null
      ? "none"
      : view.winner === view.you
        ? "won"
        : "lost";
  const clock = view.left / TIME_LIMIT;
  return (
    <div
      class={`bt-seat bt-seat--${seat}${live ? " bt-seat--live" : ""}`}
      data-testid={`blade-${seat}`}
      data-phase={phase}
      data-ready={view.ready ? "true" : "false"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="bt-svg"
        viewBox={viewBoxOf(frame)}
        preserveAspectRatio="none"
        role="img"
        aria-label={fill(text.field, {
          viewer: boardViewer(seat, online),
          me: sideName(mode, seat),
          mine: view.points[seat],
          them: rivalLabel,
          theirs: view.points[rival],
        })}
      >
        <Floor />
        {view.rival.targets.map((at) => (
          <Target key={`r${at.x}`} at={at} owner={rival} />
        ))}
        {view.me.targets.map((at) => (
          <Target key={`m${at.x}`} at={at} owner={seat} />
        ))}
        <Held
          hand={view.rival.hand}
          guard={view.rival.guard}
          owner={rival}
          ring={0}
          reload={theirReload}
          live={false}
          testId={`hand-rival-${seat}`}
        />
        <Held
          hand={view.me.hand}
          guard={view.me.guard}
          owner={seat}
          ring={ring}
          reload={myReload}
          live={live}
          testId={`hand-own-${seat}`}
        />
        {view.rival.blade.mode !== "hand" ? (
          <Blade
            blade={view.rival.blade}
            owner={rival}
            testId={`blade-rival-${seat}`}
            wobble={!reducedMotion}
            streak={!reducedMotion}
          />
        ) : null}
        {view.me.blade.mode !== "hand" ? (
          <Blade
            blade={view.me.blade}
            owner={seat}
            testId={`blade-own-${seat}`}
            wobble={!reducedMotion}
            streak={!reducedMotion}
          />
        ) : null}
      </svg>
      <GameScore
        label={sideText(mode, seat, playText.yourPoints, playText.theirPoints)}
        value={view.points[seat]}
        of={TARGET_POINTS}
        data-testid={`points-${seat}-${seat}`}
        data-points={view.points[seat]}
        style={{ borderBottom: `3px solid var(--duo-${seat === "p1" ? "red" : "blue"})` }}
      />
      <GameScore
        corner="right"
        label={sideText(mode, rival, playText.yourPoints, playText.theirPoints)}
        value={view.points[rival]}
        of={TARGET_POINTS}
        data-testid={`points-${rival}-${seat}`}
        data-points={view.points[rival]}
        style={{ borderBottom: `3px solid var(--duo-${rival === "p1" ? "red" : "blue"})` }}
      />
      <TurnPrompt class="duo-hud--teach" data-testid={`status-${seat}`}>
        {status}
      </TurnPrompt>
      <div
        class="bt-clock"
        aria-hidden="true"
        data-testid={`clock-${seat}`}
        data-fill={clock.toFixed(2)}
      >
        <i class="bt-clock__fill" style={{ width: `${clock * 100}%` }} />
      </div>
    </div>
  );
}
