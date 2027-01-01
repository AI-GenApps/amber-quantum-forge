import type { GestureSink, Seat } from "@web-games/two-player-core";
import type { StampedeAction, StampedeView } from "@web-games/two-player-core/games/93-stampede";
import { HAZARD_KINDS, JUMP_STEPS } from "@web-games/two-player-core/games/93-stampede";
import { useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { Backdrop, Boulder, Critter, EdgeWarning, Runner } from "./art";
import { CANVAS, labelFor, seatName } from "./frame";
import { text } from "./messages";
import "./stampede.css";
import { useStampedeFeel } from "./useStampedeFeel";

/** Steps since the runner left the ground, while the dust ring is still showing. */
const useRing = (view: StampedeView, seat: Seat, enabled: boolean): number | null => {
  const started = useRef<number | null>(null);
  const was = useRef(false);
  const runner = view.runners[seat];
  if (runner.airborne && !was.current) started.current = view.tick;
  if (!runner.airborne && view.tick < (started.current ?? 0)) started.current = null;
  was.current = runner.airborne;
  if (!enabled || started.current === null) return null;
  const age = view.tick - started.current;
  return age >= 0 && age <= JUMP_STEPS ? age : null;
};

/** One seat of Boulder Leap: its own lane upright, a runner on the ground and a whole-half jump pad. */
export function StampedeSeat(props: SeatProps<StampedeView, StampedeAction>) {
  const { seat, view, submit, feel, isBot, size, reducedMotion } = props;
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            // Any tap in the half jumps; a tap in the air or the recovery is refused by the core.
            down: (_id, point) => {
              if (submit({ type: "jump" })) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  useStampedeFeel(seat, view, feel);
  const ring = useRing(view, seat, !reducedMotion);

  const mine = view.runners[seat];
  const theirs = view.runners[rival];
  const label = labelFor(view, seat, isBot, props.mode);
  const state =
    view.winner === null
      ? "open"
      : view.winner === "draw"
        ? "draw"
        : view.winner === seat
          ? "won"
          : "lost";

  return (
    <div
      class={`stp stp--${seat}`}
      data-testid={`stampede-${seat}`}
      data-state={state}
      data-alive={mine.alive ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="stp__lane"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(props.online ? text.yourLane : text.lane, {
          side: seatName(seat),
          cleared: mine.cleared,
          name: opponentName(props.mode, seat),
          theirs: theirs.cleared,
        } as never)}
      >
        <Backdrop seat={seat} tick={view.tick} still={reducedMotion} />
        {view.hazards.map((hazard) =>
          hazard.telegraph ? (
            <EdgeWarning key={`w${hazard.id}`} hazard={hazard} still={reducedMotion} />
          ) : hazard.kind === "boulder" ? (
            <Boulder key={hazard.id} hazard={hazard} r={HAZARD_KINDS.boulder.radius} />
          ) : (
            <Critter key={hazard.id} hazard={hazard} r={HAZARD_KINDS.critter.radius} />
          ),
        )}
        <Runner seat={seat} runner={mine} ring={ring} />
      </svg>
      <GameScore
        label={text.jumped}
        value={mine.cleared}
        data-testid={`stampede-cleared-${seat}`}
        data-count={mine.cleared}
      />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={theirs.alive ? theirs.cleared : text.out}
        corner="right"
        data-testid={`stampede-rival-${seat}`}
        data-count={theirs.cleared}
        data-alive={theirs.alive ? "true" : "false"}
      />
      <GameHint
        class={`stp__label stp__label--${label.tone}`}
        data-testid={`stampede-label-${seat}`}
      >
        {label.text}
      </GameHint>
    </div>
  );
}
