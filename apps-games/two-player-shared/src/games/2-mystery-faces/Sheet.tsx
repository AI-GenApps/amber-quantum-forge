import type { Exchange } from "@web-games/two-player-core/games/2-mystery-faces";
import { QUESTIONS } from "@web-games/two-player-core/games/2-mystery-faces";
import { text } from "./messages";

export interface SheetProps {
  seat: string;
  asked: readonly Exchange[];
  onAsk(question: number): void;
  onClose(): void;
}

/** The question menu: two columns of 18 yes or no questions, asked ones crossed out. */
export function QuestionSheet({ seat, asked, onAsk, onClose }: SheetProps) {
  const answers = new Map(asked.map((e) => [e.question, e.answer]));
  return (
    <dialog open class="mf-sheet" data-testid={`mf-sheet-${seat}`} aria-label={text.menu}>
      <div class="mf-sheet__bar">
        <p class="mf-sheet__title">{text.askOne}</p>
        <button
          type="button"
          class="mf-btn mf-btn--quiet"
          data-testid={`mf-sheet-close-${seat}`}
          onClick={onClose}
        >
          {text.close}
        </button>
      </div>
      <div class="mf-sheet__list">
        {QUESTIONS.map((question, index) => {
          const answer = answers.get(index);
          return (
            <button
              key={question.label}
              type="button"
              class={`mf-q${answer === undefined ? "" : " mf-q--asked"}`}
              data-testid={`mf-q-${seat}-${index}`}
              disabled={answer !== undefined}
              onClick={() => onAsk(index)}
            >
              <span class="mf-q__text">{text.questions[index]}</span>
              {answer === undefined ? null : (
                <span class="mf-q__ans">{answer ? text.yes : text.no}</span>
              )}
            </button>
          );
        })}
      </div>
    </dialog>
  );
}
