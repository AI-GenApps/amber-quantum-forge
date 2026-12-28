import type { Seat } from "@web-games/two-player-core";
import type { Exchange } from "@web-games/two-player-core/games/2-mystery-faces";
import { QUESTION_COUNT, QUESTION_LABELS } from "@web-games/two-player-core/games/97-animal-quiz";
import { type AqLayout, sheetOrigin } from "./layout";

export interface QuestionSheetProps {
  layout: AqLayout;
  seat: Seat;
  /** The questions this seat already asked, with the answers. */
  asked: readonly Exchange[];
  onAsk(question: number): void;
  onBack(): void;
}

/** The question menu: three columns of buttons, asked ones crossed out with their answer. */
export function QuestionSheet({ layout, seat, asked, onAsk, onBack }: QuestionSheetProps) {
  const answers = new Map(asked.map((e) => [e.question, e.answer]));
  return (
    <div class="aq-sheet" data-testid={`aq-sheet-${seat}`}>
      <div class="aq-sheet__head" style={{ height: `${layout.sheetHeadH}px` }}>
        <p class="aq-sheet__title">Ask about their animal</p>
        <button
          type="button"
          class="duo-button aq-back"
          data-testid={`aq-back-${seat}`}
          onClick={onBack}
        >
          Back
        </button>
      </div>
      {Array.from({ length: QUESTION_COUNT }, (_, index) => {
        const at = sheetOrigin(layout, index);
        const answer = answers.get(index);
        const used = answer !== undefined;
        return (
          <button
            key={index}
            type="button"
            class={`aq-q${used ? " aq-q--used" : ""}`}
            data-testid={`aq-q-${seat}-${index}`}
            data-answer={used ? (answer ? "yes" : "no") : undefined}
            disabled={used}
            style={{
              left: `${at.x}px`,
              top: `${at.y}px`,
              width: `${layout.sheetColW}px`,
              height: `${layout.sheetRowH}px`,
            }}
            onClick={() => onAsk(index)}
          >
            <span class="aq-q__text">{QUESTION_LABELS[index]}</span>
            {used ? <span class="aq-q__answer">{answer ? "Yes" : "No"}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
