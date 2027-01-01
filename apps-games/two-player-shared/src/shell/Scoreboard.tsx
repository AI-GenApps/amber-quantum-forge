import { fill } from "../i18n";
import { plural } from "../i18n/format";
import { scoreText } from "./messages/score";
import { seatText } from "./messages/seats";
import type { Tally } from "./tally";

export interface ScoreboardProps {
  tally: Readonly<Tally>;
  onReset(): void;
}

/** The local tournament between two friends: matches won by Red and Blue, since the last reset. */
export function Scoreboard({ tally, onReset }: ScoreboardProps) {
  const played = tally.p1 + tally.p2 + tally.draws;
  return (
    <section class="duo-scoreboard" data-testid="scoreboard" aria-label={scoreText.board}>
      <span class="duo-scoreboard__side duo-scoreboard__side--p1">
        <strong data-testid="wins-p1">{tally.p1}</strong> {seatText.red}
      </span>
      <span class="duo-scoreboard__side duo-scoreboard__side--p2">
        <strong data-testid="wins-p2">{tally.p2}</strong> {seatText.blue}
      </span>
      <span class="duo-scoreboard__mid">
        {played === 0
          ? scoreText.none
          : tally.draws > 0
            ? fill(scoreText.playedDrawn, {
                played: plural(scoreText.played, played),
                drawn: plural(scoreText.drawn, tally.draws),
              })
            : plural(scoreText.played, played)}
      </span>
      {played > 0 ? (
        <button
          type="button"
          class="duo-button duo-scoreboard__reset"
          data-testid="scoreboard-reset"
          onClick={onReset}
        >
          {scoreText.reset}
        </button>
      ) : null}
    </section>
  );
}
