import type { ComponentChildren } from "preact";
import {
  Board,
  letter,
  type QuizView,
  standings,
} from "../../two-player-shared/src/games/120-quiz-night/Board";
import "./quiz.css";
export function Quiz({
  view: v,
  name: playerName,
  seq,
  result,
  children,
}: {
  view: QuizView;
  name: (n: number) => string;
  seq: number;
  result: ComponentChildren;
  children: ComponentChildren;
}) {
  const name = (seat: number) => {
    const label = playerName(seat);
    return label.length > 12 ? seat + " · " + label : label;
  };
  return (
    <div
      class="tv-contest tv-quiz"
      data-game={v.game}
      data-phase={v.phase}
      data-number={v.question}
      data-seq={seq}
    >
      <Board view={v} name={name} />
      <div class="tv-panel">
        <header>
          <b>Quiz Night</b>
          {children}
        </header>
        {result && <div class="tv-card tv-yellow tv-win">{result}</div>}
        <b>
          {v.answer !== null
            ? "Correct answer · " + letter(v.answer)
            : v.rows.filter((r) => r.answered).length + " of " + v.rows.length + " locked"}
        </b>
        {standings(v).map((r) => (
          <div key={r.seat} class="tv-card tv-standing" data-hit={r.gain > 0}>
            <div>
              <b>{name(r.seat)}</b>
              <span>
                {v.answer === null
                  ? r.answered
                    ? "Locked"
                    : "Thinking…"
                  : r.choice === null
                    ? "No answer"
                    : letter(r.choice) + " · +" + r.gain}
              </span>
            </div>
            <strong>{r.points}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
