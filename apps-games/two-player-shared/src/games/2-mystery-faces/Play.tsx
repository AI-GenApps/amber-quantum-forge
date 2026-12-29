import type {
  DeductionAction,
  DeductionView,
} from "@web-games/two-player-core/games/2-mystery-faces";
import { FACES, positionLabel } from "@web-games/two-player-core/games/2-mystery-faces";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { FaceArt } from "./FaceArt";
import { FaceGrid } from "./FaceGrid";
import { Answer, questionLabel } from "./Panels";
import { QuestionSheet } from "./Sheet";

export interface PlayProps {
  seat: SeatProps["seat"];
  view: DeductionView;
  /** True when this seat may act now. */
  mine: boolean;
  online: boolean;
  submit: SeatProps<DeductionView, DeductionAction>["submit"];
  feel: SeatProps["feel"];
  cardW: number;
  cardH: number;
  /** A short half: six columns of faces, with the buttons in the header row. */
  short: boolean;
  /** Returns true when a second finger made the tap, which is dropped. */
  ignore(): boolean;
  rivalName: string;
}

const statusOf = (
  view: DeductionView,
  mine: boolean,
  guessing: boolean,
  waiting: string,
): string => {
  if (!mine) return waiting;
  if (view.phase === "pick") return "Choose your face, then Confirm";
  if (view.phase === "answered") return questionLabel(view.asked[view.asked.length - 1]);
  return guessing ? "Tap the face you think it is" : "Ask a question, or guess";
};

/** What the rival asked about this seat's face, with the answer: the one thing it learns from them. */
const askedOfMe = (view: DeductionView, rivalName: string): string => {
  const last = view.askedOfMe[view.askedOfMe.length - 1];
  return last === undefined
    ? ""
    : `${rivalName} asked: ${questionLabel(last)} ${last.answer ? "Yes" : "No"}`;
};

/** The seat that owns the screen: pick, ask, answer and guess, with this seat's secret in a corner. */
export function Play({
  seat,
  view,
  mine,
  online,
  submit,
  feel,
  cardW,
  cardH,
  short,
  ignore,
  rivalName,
}: PlayProps) {
  const [marked, setMarked] = useState<number | null>(null);
  const [guessing, setGuessing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const lit = useMemo(() => new Set(view.candidates), [view.candidates]);
  const secret = view.secret === null ? null : FACES[view.secret];
  const last = view.asked[view.asked.length - 1];

  // The answer arrives as this panel opens (a new question remounts it): a ping for yes, a tap for no.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on mount
  useEffect(() => {
    if (mine && view.phase === "answered" && last) feel.emit(last.answer ? "score" : "tap");
  }, []);

  const send = (action: DeductionAction): void => {
    if (!ignore() && mine && submit(action)) feel.emit("tap");
  };
  const onCard = (face: number): void => {
    if (ignore()) return;
    setMarked((now) => (now === face ? null : face));
  };
  const picking = mine && view.phase === "pick";
  const guessMode = mine && view.phase === "ask" && guessing;
  const status = statusOf(
    view,
    mine,
    guessing,
    online
      ? `${view.candidates.length} faces left`
      : view.phase === "pick"
        ? "Waiting for the pick"
        : "Waiting",
  );
  const hopeless = marked !== null && !lit.has(marked);

  return (
    <div
      class={`mf-play${online ? " mf-play--online" : ""}${short ? " mf-play--short" : ""}${guessMode && marked !== null ? " mf-play--confirm" : ""}`}
      data-testid={`mf-play-${seat}`}
      data-phase={view.phase}
      data-mine={mine ? "true" : "false"}
    >
      <div class="mf-head">
        <div class="mf-head__text">
          <p class="mf-status duo-hud duo-hud--inline" data-testid={`mf-status-${seat}`}>
            {status}
          </p>
          <p class="mf-detail" data-testid={`mf-detail-${seat}`}>
            {askedOfMe(view, rivalName)}
          </p>
        </div>
        {secret ? (
          <div class="mf-badge" data-testid={`mf-secret-${seat}`} data-face={view.secret}>
            <FaceArt
              face={secret}
              index={view.secret as number}
              size={30}
              title="Your secret face"
            />
            <span>Secret</span>
          </div>
        ) : null}
      </div>
      <FaceGrid
        seat={seat}
        layout={view.layout}
        lit={lit}
        marked={picking || guessMode ? marked : null}
        tappable={picking || guessMode}
        cardW={cardW}
        cardH={cardH}
        turned={short}
        onCard={onCard}
      />
      <div class="mf-controls">
        {picking ? (
          <button
            type="button"
            class="mf-btn mf-btn--go"
            data-testid={`mf-confirm-${seat}`}
            disabled={marked === null}
            onClick={() => marked !== null && send({ kind: "pick", face: marked })}
          >
            Confirm
          </button>
        ) : null}
        {mine && view.phase === "ask" && !guessing ? (
          <>
            <button
              type="button"
              class="mf-btn mf-btn--go"
              data-testid={`mf-ask-${seat}`}
              onClick={() => !ignore() && setSheet(true)}
            >
              Ask
            </button>
            <button
              type="button"
              class="mf-btn"
              data-testid={`mf-guess-${seat}`}
              onClick={() => !ignore() && setGuessing(true)}
            >
              Guess
            </button>
          </>
        ) : null}
        {guessMode && marked === null ? (
          <button
            type="button"
            class="mf-btn"
            data-testid={`mf-guess-cancel-${seat}`}
            onClick={() => setGuessing(false)}
          >
            Cancel
          </button>
        ) : null}
        {guessMode && marked !== null ? (
          <div class="mf-confirm" data-testid={`mf-guess-bar-${seat}`}>
            <FaceArt
              face={FACES[marked] as NonNullable<(typeof FACES)[number]>}
              index={marked}
              size={44}
              title={`Card ${positionLabel(view.layout.indexOf(marked))}`}
            />
            <div class="mf-confirm__text">
              <p>Is it this one?</p>
              {hopeless ? <p class="mf-confirm__warn">Your answers ruled it out</p> : null}
            </div>
            <button
              type="button"
              class="mf-btn mf-btn--go"
              data-testid={`mf-guess-yes-${seat}`}
              onClick={() => marked !== null && send({ kind: "guess", face: marked })}
            >
              Yes, guess
            </button>
            <button
              type="button"
              class="mf-btn"
              data-testid={`mf-guess-no-${seat}`}
              onClick={() => setMarked(null)}
            >
              Cancel
            </button>
          </div>
        ) : null}
        {mine && view.phase === "answered" && last ? (
          <>
            <Answer exchange={last} seat={seat} />
            <button
              type="button"
              class="mf-btn mf-btn--go"
              data-testid={`mf-done-${seat}`}
              onClick={() => send({ kind: "done" })}
            >
              Done
            </button>
          </>
        ) : null}
      </div>
      {mine && sheet && view.phase === "ask" ? (
        <QuestionSheet
          seat={seat}
          asked={view.asked}
          onClose={() => setSheet(false)}
          onAsk={(question) => {
            if (ignore()) return;
            setSheet(false);
            send({ kind: "ask", question });
          }}
        />
      ) : null}
    </div>
  );
}
