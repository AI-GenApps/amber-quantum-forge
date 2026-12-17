import type { GestureSink } from "@web-games/two-player-core";
import type { TugAction, TugView } from "@web-games/two-player-core/games/31-tug-of-war";
import { useMemo } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { flagY, ropeLayout, strandPath } from "./rope";
import "./tugOfWar.css";

const label = (props: SeatProps<TugView, TugAction>): string => {
  const { view, phase, isBot, seat } = props;
  if (phase === "countdown") return "Get ready";
  if (view.winner !== null) return view.winner === seat ? "Pulled it!" : "Dragged over";
  return isBot ? "Bot taps here" : "Tap anywhere!";
};

/** Capstan handle: a round wheel with spokes, drawn at a rope end. */
function Capstan({ x, y, tone }: { x: number; y: number; tone: "mine" | "rival" }) {
  return (
    <g class={`tug-capstan tug-capstan--${tone}`} transform={`translate(${x} ${y})`}>
      <circle r="17" />
      <path d="M-17 0H17M0 -17V17M-12 -12L12 12M12 -12L-12 12" />
      <circle r="5" class="tug-capstan__hub" />
    </g>
  );
}

/** One seat of Tug of War: a full-half tap pad and a view of the whole rope from this seat's end. */
export function TugSeat(props: SeatProps<TugView, TugAction>) {
  const { seat, view, submit, feel, isBot, size, reducedMotion } = props;
  const rope = useMemo(() => ropeLayout(size), [size]);
  const strands = useMemo(() => [strandPath(rope, 0), strandPath(rope, Math.PI)], [rope]);
  const ticks = useMemo(
    () => Array.from({ length: view.target * 2 + 1 }, (_, i) => i - view.target),
    [view.target],
  );

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (submit({ type: "tap" })) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const y = flagY(rope, view.pull, view.target);
  const rival = seat === "p1" ? "p2" : "p1";
  const mine = view.taps[seat];
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  return (
    <div
      class={`tug tug--${seat} tug--${state}`}
      data-testid={`tug-${seat}`}
      data-pull={view.pull}
      data-state={state}
    >
      <div
        key={reducedMotion ? 0 : mine}
        class={mine > 0 && !reducedMotion ? "tug__pulse" : "tug__pulse tug__pulse--still"}
        aria-hidden="true"
      />
      <svg
        class="tug__rope"
        width={rope.width}
        height={rope.height}
        viewBox={`0 0 ${rope.width} ${rope.height}`}
        role="img"
        aria-label={`The flag is ${Math.abs(view.pull)} notches ${view.pull >= 0 ? "toward you" : "toward your rival"}`}
      >
        <line
          class="tug__line tug__line--rival"
          x1="0"
          x2={rope.width}
          y1={rope.top}
          y2={rope.top}
        />
        <line
          class="tug__line tug__line--mine"
          x1="0"
          x2={rope.width}
          y1={rope.bottom}
          y2={rope.bottom}
        />
        {ticks.map((n) => {
          const ty = flagY(rope, n, view.target);
          const major = n === 0;
          return (
            <line
              key={n}
              class={major ? "tug__tick tug__tick--centre" : "tug__tick"}
              x1={rope.x - (major ? 30 : 16)}
              x2={rope.x + (major ? 30 : 16)}
              y1={ty}
              y2={ty}
            />
          );
        })}
        <path class="tug__strand tug__strand--under" d={strands[0]} />
        <path class="tug__strand tug__strand--over" d={strands[1]} />
        <Capstan x={rope.x} y={rope.top - 4} tone="rival" />
        <Capstan x={rope.x} y={rope.bottom + 4} tone="mine" />
        <g
          class="tug__flag"
          data-testid={`tug-flag-${seat}`}
          transform={`translate(${rope.x} ${y})`}
        >
          <circle r="7" class="tug__knot" />
          <path d="M0 -4V-34L28 -24L0 -14" class="tug__pennant" />
        </g>
      </svg>
      <p class="tug__count" data-testid={`tug-taps-${seat}`}>
        {mine}
      </p>
      <p class="tug__rival" data-testid={`tug-rival-${seat}`}>
        {view.taps[rival]}
      </p>
      <p class="tug__label" data-testid={`tug-label-${seat}`}>
        {label(props)}
      </p>
    </div>
  );
}
