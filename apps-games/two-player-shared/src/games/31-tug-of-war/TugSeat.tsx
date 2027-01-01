import type { GestureSink } from "@web-games/two-player-core";
import type { TugAction, TugView } from "@web-games/two-player-core/games/31-tug-of-war";
import { useMemo } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { flagY, ropeLayout, strandPath } from "./rope";
import "./tugOfWar.css";
import { plural } from "../../i18n/format";
import { winText } from "../../shell/seats";
import { text } from "./messages";

const label = (props: SeatProps<TugView, TugAction>): string => {
  const { view, phase, isBot, seat, mode } = props;
  if (phase === "countdown") return text.getReady;
  if (view.winner !== null) {
    return view.winner === seat ? text.pulled : winText(mode, view.winner);
  }
  return isBot ? text.botTaps : text.tapAnywhere;
};

/** A round-headed puller leaning back on the rope end, heels dug in; `flip` faces the other way. */
function Puller({ x, y, tone, flip }: { x: number; y: number; tone: "p1" | "p2"; flip: boolean }) {
  return (
    <g
      class={`tug-puller tug-puller--${tone}`}
      transform={`translate(${x} ${y}) scale(1 ${flip ? -1 : 1})`}
    >
      <path class="tug-puller__leg" d="M-9 14L-22 34H-31M9 14L22 34H31" />
      <path class="tug-puller__body" d="M-17 -2Q0 -12 17 -2L12 20Q0 26 -12 20Z" />
      <path class="tug-puller__arm" d="M-15 2L-3 -12M15 2L3 -12" />
      <circle class="tug-puller__hand" cx="0" cy="-13" r="6" />
      <circle class="tug-puller__head" cx="0" cy="17" r="12" />
      <path class="tug-puller__face" d="M-6 14L-2 16M6 14L2 16M-4 23Q0 20 4 23" />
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
        aria-label={plural(text.flag, Math.abs(view.pull), {
          name: view.pull >= 0 ? sideName(props.mode, seat) : opponentName(props.mode, seat),
        })}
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
        <ellipse class="tug__mud" cx={rope.x} cy={rope.mid} rx={46} ry={13} />
        <Puller x={rope.x} y={rope.top} tone={rival} flip />
        <Puller x={rope.x} y={rope.bottom} tone={seat} flip={false} />
        <g
          class="tug__flag"
          data-testid={`tug-flag-${seat}`}
          transform={`translate(${rope.x} ${y})`}
        >
          <circle r="7" class="tug__knot" />
          <path d="M0 -4V-34L28 -24L0 -14" class="tug__pennant" />
        </g>
      </svg>
      <GameScore label={text.taps} value={mine} data-testid={`tug-taps-${seat}`} />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={view.taps[rival]}
        corner="right"
        data-testid={`tug-rival-${seat}`}
      />
      <GameHint class="tug__label" data-testid={`tug-label-${seat}`}>
        {label(props)}
      </GameHint>
    </div>
  );
}
