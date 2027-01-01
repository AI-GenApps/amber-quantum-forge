import type { GestureSink } from "@web-games/two-player-core";
import {
  BASKETS_TO_WIN,
  COURT_H,
  COURT_W,
  type FlapAction,
  type HoopView,
} from "@web-games/two-player-core/games/87-hoop-flap";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { Ball, HoopBack, HoopFront, Scenery, StarBurst } from "./Art";
import { courtToRegion, flapped, labelFor, rivalOf, SCENE, SEAT_COLOUR } from "./court";
import { text } from "./messages";
import "./hoopFlap.css";

interface Seen {
  y: number;
  vy: number;
}

/** Counts the flaps the ball showed, whoever made them (a finger or the bot). */
const useFlapCount = (view: HoopView): number => {
  const last = useRef<Seen | null>(null);
  const count = useRef(0);
  const { y, vy } = view.ball;
  if (last.current?.y !== y || last.current?.vy !== vy) {
    if (flapped(last.current, { y, vy })) count.current += 1;
    last.current = { y, vy };
  }
  return count.current;
};

const lift = (finger: { current: number | null }, id: number): void => {
  if (finger.current === id) finger.current = null;
};

/** One seat of Hoop Flap: its own court upright, the whole half is one flap pad. */
export function HoopSeat(props: SeatProps<HoopView, FlapAction>) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const rival = rivalOf(seat);
  const finger = useRef<number | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            // One finger flaps; a second finger down at the same time is ignored.
            down: (id, point) => {
              if (finger.current !== null && finger.current !== id) return;
              finger.current = id;
              if (submit({ type: "flap" })) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: (id) => lift(finger, id),
            cancel: (id) => lift(finger, id),
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const flaps = useFlapCount(view);
  const mine = view.baskets[seat];
  const before = useRef(mine);
  const ringAt = useRef({ x: view.ring.x, y: view.ring.y });
  if (view.ring.active) ringAt.current = { x: view.ring.x, y: view.ring.y };
  useEffect(() => {
    if (mine > before.current) {
      feel.emit("score", { seat, ...courtToRegion(size, view.ball) });
    }
    before.current = mine;
  }, [mine, feel, seat, size, view.ball]);

  const label = labelFor(view, phase, isBot, opponentName(props.mode, seat));
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const colour = SEAT_COLOUR[seat];
  const { ring, ball } = view;

  return (
    <div
      class={`hf hf--${seat} hf--${state}`}
      data-testid={`hoop-${seat}`}
      data-state={state}
      data-baskets={mine}
      data-rival-baskets={view.baskets[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="hf__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.court, {
          mine,
          total: BASKETS_TO_WIN,
          name: opponentName(props.mode, seat),
          theirs: view.baskets[rival],
        })}
      >
        <rect class="hf__court" x="0" y="0" width={COURT_W} height={COURT_H} />
        <rect class="hf__floor" x="0" y={COURT_H} width={COURT_W} height={SCENE.height - COURT_H} />
        <Scenery />
        <HoopBack
          testId={`hoop-ring-${seat}`}
          x={ring.x}
          y={ring.y}
          colour={colour}
          active={ring.active}
        />
        {ring.active ? null : (
          <StarBurst testId={`hoop-burst-${seat}`} x={ringAt.current.x} y={ringAt.current.y} />
        )}
        <Ball
          testId={`hoop-ball-${seat}`}
          x={ball.x}
          y={ball.y}
          flaps={flaps}
          still={reducedMotion}
        />
        <HoopFront x={ring.x} y={ring.y} colour={colour} />
      </svg>
      <GameScore
        label={text.baskets}
        value={mine}
        of={BASKETS_TO_WIN}
        data-testid={`hoop-count-${seat}`}
      />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={view.baskets[rival]}
        corner="right"
        data-testid={`hoop-rival-${seat}`}
      />
      {(!props.online || phase !== "match-end") && (
        <GameHint class={`hf__label hf__label--${label.tone}`} data-testid={`hoop-label-${seat}`}>
          {label.text}
        </GameHint>
      )}
    </div>
  );
}
