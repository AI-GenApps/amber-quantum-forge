import { otherSeat, type Seat } from "@web-games/two-player-core";
import type {
  DeductionAction,
  DeductionView,
} from "@web-games/two-player-core/games/2-mystery-faces";
import { QUESTION_LABELS, ROSTER } from "@web-games/two-player-core/games/97-animal-quiz";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { sideName } from "../../shell/SeatOverlay";
import { opponentName, sideSays } from "../../shell/seats";
import { AnimalArt } from "./AnimalArt";
import { Grid, titleCase } from "./AnimalCard";
import { aqLayout } from "./layout";
import { AnswerCard, BotPanel, Cover, GuessConfirm, MiniGrid, Reveal } from "./Panels";
import { QuestionSheet } from "./QuestionSheet";
import { useCardTaps } from "./useCardTaps";
import "./animalQuiz.css";

type Props = SeatProps<DeductionView, DeductionAction>;

/** What a seat shows: nothing (cover), the bot's status, or one step of its own turn. */
export type Face = "cover" | "bot" | "pick" | "ask" | "answered" | "wait" | "over";
type Ui = "browse" | "ask" | "guess";

export const faceOf = ({
  view,
  seat,
  mode,
  isBot,
}: Pick<Props, "view" | "seat" | "mode" | "isBot">): Face => {
  if (view.phase === "over" || view.winner !== null) return "over";
  if (isBot) return "bot";
  if (view.turn !== seat) return mode === "friend" ? "cover" : "wait";
  return view.phase === "pick" ? "pick" : view.phase === "answered" ? "answered" : "ask";
};

const nameOf = (animal: number | null): string =>
  animal === null ? "" : titleCase(ROSTER[animal]?.name ?? "");

/** The line above the cards. */
export const statusText = (
  props: Pick<Props, "view" | "seat" | "phase" | "mode">,
  face: Face,
  ui: Ui,
  choice: number | null,
): string => {
  const { view, seat, phase, mode } = props;
  if (face === "over") {
    const winner = view.winner === "p1" || view.winner === "p2" ? view.winner : null;
    return winner === null ? "Round over" : `${sideSays(mode, winner, "win", "wins")} this round`;
  }
  if (phase !== "playing") return "Get ready";
  switch (face) {
    case "cover":
      return "Look away";
    case "bot":
      return view.phase === "pick"
        ? "Choosing an animal"
        : view.phase === "answered"
          ? "Reading the answer"
          : "Thinking of a question";
    case "pick":
      return choice === null ? "Pick a secret animal" : `Confirm ${nameOf(choice)}?`;
    case "ask":
      if (ui === "ask") return "Pick a question";
      if (ui === "guess") return choice === null ? "Tap your guess" : "Is that your guess?";
      return `Ask or guess, ${view.candidates.length} left`;
    case "answered": {
      const last = view.asked[view.asked.length - 1];
      return last ? `${opponentName(mode, seat)} said ${last.answer ? "yes" : "no"}` : "Answer";
    }
    default:
      return view.phase === "pick" ? "Bot is choosing" : "Bot is thinking";
  }
};

/** One seat of Animal Quiz. A seat that is not acting shows a cover; a bot's seat shows no secrets. */
export function AnimalSeat(props: Props) {
  const { seat, view, phase, mode, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => aqLayout(size), [size]);
  const face = faceOf(props);
  const acting = phase === "playing" && (face === "pick" || face === "ask" || face === "answered");
  const [ui, setUi] = useState<Ui>("browse");
  const [choice, setChoice] = useState<number | null>(null);

  // A new step of the round (a pick, an answer, a turn handed over) clears the seat's own choices.
  const step = `${view.phase}:${view.turn}:${view.asked.length}:${view.winner}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step key says when to reset
  useEffect(() => {
    setUi("browse");
    setChoice(null);
  }, [step]);

  // One seat plays the sound for every answer, whoever asked.
  const exchanges = view.asked.length + view.askedOfMe.length;
  const seen = useRef(exchanges);
  useEffect(() => {
    const before = seen.current;
    seen.current = exchanges;
    if (seat !== "p1" || exchanges <= before) return;
    const latest =
      view.asked.length > 0 && view.turn === seat
        ? view.asked[view.asked.length - 1]
        : view.askedOfMe[view.askedOfMe.length - 1];
    feel.emit(latest?.answer ? "score" : "tap", { seat, x: size.width / 2, y: size.height / 2 });
  }, [exchanges, seat, view, feel, size]);

  const guessing = face === "ask" && ui === "guess" && choice === null;
  const cardsLive = acting && (face === "pick" || guessing);
  const tap = useCallback(
    (animal: number): void => {
      if (!cardsLive) return;
      setChoice((now) => (face === "pick" && now === animal ? null : animal));
    },
    [cardsLive, face],
  );
  useCardTaps(cardsLive, layout, (position) => {
    const animal = view.layout[position];
    if (animal !== undefined) tap(animal);
  });

  const send = (action: DeductionAction, sound = true): void => {
    if (submit(action) && sound) feel.emit("tap", { seat, x: size.width / 2, y: layout.barTop });
  };
  const who = (s: Seat): string => sideName(mode, s);
  const status = statusText(props, face, ui, choice);
  const last = view.asked[view.asked.length - 1];
  const lastAskedOfMe = view.askedOfMe[view.askedOfMe.length - 1];
  const rival = otherSeat(seat);
  const showSecret = face === "ask" || face === "answered" || face === "wait";
  const guess = view.guess;
  const guessLine = guess
    ? `${who(guess.seat)} guessed ${nameOf(guess.face)}, ${view.winner === guess.seat ? "right" : "wrong"}`
    : "";

  return (
    <div
      class={`aq aq--${seat}${reducedMotion ? " aq--still" : ""}`}
      data-testid={`aq-${seat}`}
      data-face={face}
      data-phase={view.phase}
      data-turn={view.turn}
      data-ui={ui}
      data-enabled={acting ? "true" : "false"}
    >
      {face === "cover" ? null : (
        <p
          class="aq__head"
          data-testid={`aq-status-${seat}`}
          style={{ height: `${layout.headH}px` }}
          aria-live="polite"
        >
          <span class="aq__say duo-hud duo-hud--inline">{status}</span>
          {showSecret && view.secret !== null ? (
            <span
              class="aq__badge"
              data-testid={`aq-secret-${seat}`}
              data-animal={ROSTER[view.secret]?.name}
            >
              <AnimalArt name={ROSTER[view.secret]?.name ?? ""} height={20} />
              <span>{nameOf(view.secret)}</span>
            </span>
          ) : null}
        </p>
      )}

      {face === "cover" ? <Cover seat={seat} who={who(view.turn)} /> : null}
      {face === "bot" ? <BotPanel seat={seat} say={status} asked={view.asked} /> : null}
      {face === "over" ? (
        <Reveal
          seat={seat}
          mine={view.reveal?.[seat] ?? null}
          theirs={view.reveal?.[rival] ?? null}
          guessLine={guessLine}
          mode={mode}
        />
      ) : null}

      {face === "pick" || face === "wait" || (face === "ask" && ui !== "ask") ? (
        <Grid
          layout={layout}
          seat={seat}
          order={view.layout}
          mode={
            face === "pick"
              ? "pick"
              : guessing || (face === "ask" && ui === "guess")
                ? "guess"
                : "browse"
          }
          candidates={face === "pick" ? null : view.candidates}
          choice={choice}
          secret={null}
          keys={cardsLive}
          onCard={tap}
        />
      ) : null}

      {face === "ask" && ui === "ask" ? (
        <QuestionSheet
          layout={layout}
          seat={seat}
          asked={view.asked}
          onAsk={(question) => send({ kind: "ask", question })}
          onBack={() => setUi("browse")}
        />
      ) : null}

      {face === "answered" && last ? (
        <>
          <AnswerCard layout={layout} seat={seat} exchange={last} left={view.candidates.length} />
          <MiniGrid
            layout={layout}
            seat={seat}
            order={view.layout}
            candidates={view.candidates}
            top={layout.gridTop + 104}
          />
        </>
      ) : null}

      {acting || face === "wait" ? (
        <div class="aq-bar" style={{ top: `${layout.barTop}px`, height: `${layout.barH}px` }}>
          {face === "pick" ? (
            <button
              type="button"
              class="duo-button duo-button--primary aq-bar__main"
              data-testid={`aq-confirm-pick-${seat}`}
              disabled={choice === null}
              onClick={() => choice !== null && send({ kind: "pick", face: choice })}
            >
              {choice === null ? "Confirm" : `Confirm ${nameOf(choice)}`}
            </button>
          ) : null}
          {face === "ask" && ui === "browse" ? (
            <>
              <button
                type="button"
                class="duo-button duo-button--primary aq-bar__main"
                data-testid={`aq-ask-${seat}`}
                onClick={() => setUi("ask")}
              >
                Ask
              </button>
              <button
                type="button"
                class="duo-button aq-bar__main"
                data-testid={`aq-guess-${seat}`}
                onClick={() => setUi("guess")}
              >
                Guess
              </button>
            </>
          ) : null}
          {face === "ask" && ui === "guess" ? (
            <button
              type="button"
              class="duo-button aq-bar__main"
              data-testid={`aq-guess-back-${seat}`}
              onClick={() => {
                setUi("browse");
                setChoice(null);
              }}
            >
              Back to the cards
            </button>
          ) : null}
          {face === "answered" ? (
            <button
              type="button"
              class="duo-button duo-button--primary aq-bar__main"
              data-testid={`aq-done-${seat}`}
              onClick={() => send({ kind: "done" })}
            >
              Done
            </button>
          ) : null}
          {face === "wait" ? (
            <p class="aq-bar__log" data-testid={`aq-log-${seat}`}>
              {lastAskedOfMe
                ? `Bot asked: ${QUESTION_LABELS[lastAskedOfMe.question]} ${lastAskedOfMe.answer ? "Yes" : "No"}`
                : "The bot has not asked yet."}
            </p>
          ) : null}
        </div>
      ) : null}

      {face === "ask" && ui === "guess" && choice !== null ? (
        <GuessConfirm
          seat={seat}
          animal={choice}
          onNo={() => setChoice(null)}
          onYes={() => send({ kind: "guess", face: choice }, false)}
        />
      ) : null}
    </div>
  );
}
