import type { MathAction, MathView } from "@web-games/two-player-core/games/56-quick-math";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { sideName } from "../../shell/SeatOverlay";
import { Expression } from "./Expression";
import { Pill, type PillState } from "./Pill";
import "./quickMath.css";

const PIPS = Array.from({ length: 10 }, (_, i) => i);

function Lane({
  points,
  target,
  tone,
  testId,
}: {
  points: number;
  target: number;
  tone: "mine" | "rival";
  testId: string;
}) {
  return (
    <div class={`qm-lane qm-lane--${tone}`} data-testid={testId} data-points={points}>
      <b class="qm-lane__points">{points}</b>
      <span class="qm-pips" aria-hidden="true">
        {PIPS.slice(0, target).map((i) => (
          <i key={i} class={i < points ? "qm-pip qm-pip--on" : "qm-pip"} />
        ))}
      </span>
    </div>
  );
}

const pillState = (view: MathView, index: number): PillState => {
  const { reveal } = view;
  if (reveal === null) return "idle";
  if (index === reveal.correct) return "right";
  if (index === reveal.pick) return "wrong";
  return "fade";
};

const resultLine = (view: MathView, seat: "p1" | "p2", mode: SeatProps["mode"]): string => {
  const { reveal } = view;
  if (reveal === null) return "";
  if (reveal.seat === null) return "Too slow";
  const first = sideName(mode, reveal.seat);
  const right = reveal.award === reveal.seat;
  if (reveal.seat === seat) return right ? "Correct! +1" : "Wrong, rival +1";
  return right ? `${first} got it` : "Rival slipped, +1";
};

/** One seat of Quick Math: the sum upright, three answer pills along this seat's own edge. */
export function QuickSeat(props: SeatProps<MathView, MathAction>) {
  const { seat, view, phase, isBot, mode, submit, feel, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const asking = view.reveal === null && phase === "playing";
  const shown = phase !== "countdown" && phase !== "setup";
  const canPress = asking && !isBot;

  // One seat plays the sounds and sparks for every settled question.
  const seen = useRef(view.index);
  const settled = useRef(false);
  useEffect(() => {
    if (view.index !== seen.current) {
      seen.current = view.index;
      settled.current = false;
    }
    const { reveal } = view;
    if (seat !== "p1" || reveal === null || settled.current) return;
    settled.current = true;
    const right = reveal.award !== null && reveal.award === reveal.seat;
    if (right && reveal.seat !== null) {
      feel.emit("score", { seat: reveal.seat, x: size.width / 2, y: size.height - 60 });
    } else {
      feel.emit("miss");
    }
  }, [seat, view, feel, size]);

  const press = (answer: number) => {
    if (canPress && submit({ answer }))
      feel.emit("tap", { seat, x: size.width / 2, y: size.height - 50 });
  };
  const share = view.timeTotal === 0 ? 0 : view.timeLeft / view.timeTotal;
  return (
    <div
      class={`qm qm--${seat}${reducedMotion ? " qm--still" : ""}`}
      data-testid={`qm-${seat}`}
      data-index={view.index}
      data-phase={view.reveal === null ? "open" : "reveal"}
    >
      <div class="qm-race">
        <Lane
          points={view.scores[seat]}
          target={view.target}
          tone="mine"
          testId={`qm-score-${seat}`}
        />
        <Lane
          points={view.scores[rival]}
          target={view.target}
          tone="rival"
          testId={`qm-rival-${seat}`}
        />
        {view.reveal?.award ? (
          <span
            key={view.index}
            class={`qm-plus qm-plus--${view.reveal.award === seat ? "mine" : "rival"}`}
            data-testid={`qm-plus-${seat}`}
          >
            +1
          </span>
        ) : null}
      </div>
      <div class="qm-stage">
        {shown ? (
          <Expression expression={view.expression} text={view.text} testId={`qm-expr-${seat}`} />
        ) : (
          <p class="qm-wait" data-testid={`qm-expr-${seat}`} data-text="">
            Get ready
          </p>
        )}
        <div class="qm-timer" role="presentation">
          <div
            class="qm-timer__fill"
            data-testid={`qm-timer-${seat}`}
            data-left={view.timeLeft}
            style={{ width: `${Math.round(share * 100)}%` }}
          />
        </div>
        <p class="qm-result" data-testid={`qm-result-${seat}`}>
          {resultLine(view, seat, mode)}
        </p>
      </div>
      <div class="qm-pills">
        {view.options.map((value, index) => (
          <Pill
            key={index}
            index={index}
            seat={seat}
            value={shown ? value : null}
            state={pillState(view, index)}
            disabled={!canPress}
            onPress={() => press(index)}
          />
        ))}
      </div>
    </div>
  );
}
