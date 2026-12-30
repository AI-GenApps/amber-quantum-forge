import type { View } from "./Canvas";
import "./clue.css";

export function Clue({ view: v }: { view: View }) {
  const text = v.word ?? v.mask;
  return (
    <strong class="sk-word sk-answer" aria-live="polite">
      <span
        class="sk-letters"
        data-masked={!v.word}
        style={{ "--sk-scale": (v.word ? 112 : 120) / Math.max(1, text.length) + "cqw" }}
      >
        {v.word ??
          Array.from(text, (letter, i) => (
            <em key={i} data-blank={letter === "_"} data-space={letter === " "}>
              {letter}
            </em>
          ))}
      </span>
    </strong>
  );
}
