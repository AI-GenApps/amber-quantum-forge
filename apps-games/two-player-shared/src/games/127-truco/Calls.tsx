import type { TrucoView, Word } from "@web-games/two-player-core/games/127-truco";
import { useEffect } from "preact/hooks";
import { fill } from "../../i18n";
import { text } from "./messages";
import { callHelp, callName } from "./words";

interface Props {
  view: TrucoView;
  words: readonly Word[];
  onPick(word: Word): void;
  onClose(): void;
}

/** The calls allowed now, each with what it means and what it pays. */
export function Calls({ view, words, onPick, onClose }: Props) {
  useEffect(() => {
    const key = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <>
      <button
        type="button"
        class="tr-shade"
        aria-label={text.cancel}
        tabIndex={-1}
        onClick={onClose}
      />
      <div class="tr-calls" data-testid="tr-calls">
        {view.step === "truco" && words.includes("envido") && (
          <p class="tr-calls__note">{text.helpFirst}</p>
        )}
        {words.map((word) => {
          const { to, help, yes, no } = callHelp(view, word);
          return (
            <button
              key={word}
              type="button"
              class="duo-button tr-say"
              data-testid={`tr-say-${word}`}
              onClick={() => onPick(word)}
            >
              <strong>{callName(view, word, to)}</strong>
              <span>{help}</span>
              <small>{fill(text.pays, { n: yes, m: no })}</small>
            </button>
          );
        })}
        <button
          type="button"
          class="duo-button tr-button"
          data-testid="tr-cancel"
          onClick={onClose}
        >
          {text.cancel}
        </button>
      </div>
    </>
  );
}
