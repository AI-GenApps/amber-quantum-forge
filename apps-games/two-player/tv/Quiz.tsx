import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import type { ComponentChildren } from "preact";
import {
  Board,
  letter,
  type QuizView,
  standings,
} from "../../two-player-shared/src/games/120-quiz-night/Board";
import { fill } from "../../two-player-shared/src/i18n";
import { tvText } from "../../two-player-shared/src/messages/tv";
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
          <b>{ROOM_GAMES.find((g) => g.slug === "quiz-night")?.name}</b>
          {children}
        </header>
        {result && <div class="tv-card tv-yellow tv-win">{result}</div>}
        <b>
          {v.answer !== null
            ? fill(tvText.correct, { letter: letter(v.answer)! })
            : fill(tvText.lockedCount, {
                n: v.rows.filter((r) => r.answered).length,
                total: v.rows.length,
              })}
        </b>
        {standings(v).map((r) => (
          <div key={r.seat} class="tv-card tv-standing" data-hit={r.gain > 0}>
            <div>
              <b>{name(r.seat)}</b>
              <span>
                {v.answer === null
                  ? r.answered
                    ? tvText.answered
                    : tvText.thinking
                  : r.choice === null
                    ? tvText.noAnswer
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
