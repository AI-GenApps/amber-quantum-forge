import {
  FIELD_H,
  FIELD_W,
  type RagAction,
  type RagView,
  ROUND_TICKS,
} from "@web-games/two-player-core/games/62-rag-kick";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { boardViewer, sideText } from "../../shell/seats";
import { Arena, Clouds } from "./Arena";
import { dirOf, frameFor, rivalOf, SEAT_COLOUR, SEAT_PALE, toPixel } from "./field";
import { text } from "./messages";
import { Player } from "./Player";
import { inMyFrame } from "./rival";
import { Zones } from "./Zones";
import "./rag.css";

/** A ball that changes speed by more than this in one frame was struck or bounced. */
const STRIKE = 22;

/** Sound and sparks for a strike on the ball; seat 1's copy speaks for both seats. */
const useRagFeel = ({
  seat,
  view,
  feel,
  size,
}: Pick<SeatProps<RagView, RagAction>, "seat" | "view" | "feel" | "size">): void => {
  const before = useRef<RagView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (seat !== "p1" || !last || view.tick <= last.tick || view.tick - last.tick > 3) return;
    const dv = Math.hypot(view.ball.vx - last.ball.vx, view.ball.vy - last.ball.vy);
    if (dv > STRIKE) feel.emit("tap", { seat, ...toPixel(frameFor(size), view.ball) });
  }, [seat, view, feel, size]);
};

const statusOf = (view: RagView, isBot: boolean, mode: SeatProps<RagView>["mode"]): string => {
  if (view.result === "draw") return text.noGoal;
  if (view.result) return sideText(mode, view.result, text.youGoal, text.goal);
  return isBot ? text.botHops : "";
};

/** One seat of Rag Kick: the whole pitch quarter-turned, this seat's own end at the bottom. */
export function RagSeat(props: SeatProps<RagView, RagAction>) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = rivalOf(seat);
  const frame = useMemo(() => frameFor(size), [size]);
  const now = useRef({ height: size.height, frame });
  now.current = { height: size.height, frame };
  const sink = useMemo(
    () =>
      isBot
        ? null
        : {
            // A tap hops on pointer down: the kick timing is the skill.
            down: (_id: number, point: { x: number; y: number }) => {
              const ok = submit({ type: "hop", dir: dirOf(point, now.current.height) });
              if (ok) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  useRagFeel(props);

  const foe = useMemo(() => inMyFrame(view.rival), [view.rival]);
  const wobble = reducedMotion ? null : view.tick;
  const ball = view.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const spin = (((0 - ball.x) / 4) * 180) / Math.PI;
  const clock = Math.max(0, Math.min(1, view.left / ROUND_TICKS));
  const scored = view.result === "p1" || view.result === "p2" ? view.result : null;

  return (
    <div
      class={`rag rag--${seat}`}
      data-testid={`rag-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-result={view.result ?? ""}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="rag__world"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.pitch, { name: boardViewer(seat, props.online) })}
      >
        <rect class="rag-sky-fill" x="0" y="0" width={size.width} height={size.height} />
        <Clouds width={size.width} height={size.height} reduced={reducedMotion} />
        <g transform={frame.matrix}>
          <Arena seat={seat} rival={rival} />
          {speed > 40 ? (
            <line
              class="rag-streak"
              data-testid={`rag-streak-${seat}`}
              x1={ball.x}
              y1={ball.y}
              x2={ball.x - ball.vx * 0.06}
              y2={ball.y - ball.vy * 0.06}
            />
          ) : null}
          <ellipse
            class="rag-shadow rag-shadow--ball"
            cx={ball.x}
            cy="0"
            rx={Math.max(1.5, 4 - ball.y / 25)}
            ry="1.1"
          />
          <g
            class="rag-ball"
            data-testid={`rag-ball-${seat}`}
            data-x={ball.x.toFixed(2)}
            data-y={ball.y.toFixed(2)}
            transform={`translate(${ball.x} ${ball.y}) rotate(${spin.toFixed(1)})`}
          >
            <circle class="rag-ball__body" r="4" />
            <path class="rag-ball__seam" d="M -3.6 -0.6 Q 0 -3.4 3.6 -0.6" />
            <path class="rag-ball__seam" d="M -3.6 1 Q 0 3.8 3.6 1" />
          </g>
          <Player
            avatar={foe}
            facing={-1}
            colour={SEAT_COLOUR[rival]}
            pale={SEAT_PALE[rival]}
            testId={`rag-rival-${seat}`}
            wobble={wobble}
          />
          <Player
            avatar={view.me}
            facing={1}
            colour={SEAT_COLOUR[seat]}
            pale={SEAT_PALE[seat]}
            testId={`rag-me-${seat}`}
            wobble={wobble}
          />
          {scored ? (
            <g
              class={reducedMotion ? "rag-confetti" : "rag-confetti rag-confetti--pop"}
              data-testid={`rag-confetti-${seat}`}
            >
              {Array.from({ length: 9 }, (_, i) => (
                <circle
                  key={i}
                  cx={
                    (scored === seat ? FIELD_W : 0) +
                    (scored === seat ? 6 : -6) +
                    (i % 3) * 2.2 * (scored === seat ? 1 : -1)
                  }
                  cy={FIELD_H * 0.35 + i * 4}
                  r="1.4"
                  fill={SEAT_COLOUR[scored]}
                />
              ))}
            </g>
          ) : null}
        </g>
      </svg>
      {isBot ? null : <Zones height={size.height} />}
      <div class="rag__clock" aria-hidden="true">
        <i
          data-testid={`rag-clock-${seat}`}
          data-left={clock.toFixed(2)}
          style={{ height: `${clock * 100}%` }}
        />
      </div>
      <TurnPrompt data-testid={`rag-status-${seat}`}>{statusOf(view, isBot, mode)}</TurnPrompt>
    </div>
  );
}
