import type { MathAction, MathView } from "@web-games/two-player-core/games/56-quick-math";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { GameScore, TurnPrompt } from "../../layout";
import { opponentName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { Expression } from "./Expression";
import { text } from "./messages";
import { Pill, type PillState } from "./Pill";
import "./quickMath.css";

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
  if (reveal.seat === null) return text.tooSlow;
  const right = reveal.award === reveal.seat;
  const other = opponentName(mode, seat);
  if (reveal.seat === seat) return right ? text.correct : fill(text.wrong, { name: other });
  return right
    ? sideText(mode, reveal.seat, text.youGot, text.got)
    : sideText(mode, reveal.seat, text.youSlipped, text.slipped);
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
      class={`qm qm--${seat}${props.online === true ? " qm--room" : ""}${reducedMotion ? " qm--still" : ""}`}
      data-testid={`qm-${seat}`}
      data-index={view.index}
      data-phase={view.reveal === null ? "open" : "reveal"}
    >
      <div class="qm-race">
        <GameScore
          class="duo-hud--inline qm-score--mine"
          label={playText.points}
          value={view.scores[seat]}
          of={view.target}
          data-testid={`qm-score-${seat}`}
          data-points={view.scores[seat]}
        />
        <GameScore
          class="duo-hud--inline qm-score--rival"
          label={opponentName(mode, seat)}
          value={view.scores[rival]}
          of={view.target}
          data-testid={`qm-rival-${seat}`}
          data-points={view.scores[rival]}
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
            {playText.getReady}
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
        <div class="qm-result">
          <TurnPrompt class="duo-hud--inline" data-testid={`qm-result-${seat}`}>
            {resultLine(view, seat, mode)}
          </TurnPrompt>
        </div>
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
