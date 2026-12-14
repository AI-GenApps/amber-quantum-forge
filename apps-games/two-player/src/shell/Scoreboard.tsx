import type { Tally } from "./scoreboard";

export interface ScoreboardProps {
  tally: Readonly<Tally>;
  onReset(): void;
}

/** The local tournament between two friends: matches won by Red and Blue, since the last reset. */
export function Scoreboard({ tally, onReset }: ScoreboardProps) {
  const played = tally.p1 + tally.p2 + tally.draws;
  return (
    <section class="duo-scoreboard" data-testid="scoreboard" aria-label="Tournament scoreboard">
      <span class="duo-scoreboard__side duo-scoreboard__side--p1">
        Red <strong data-testid="wins-p1">{tally.p1}</strong>
      </span>
      <span class="duo-scoreboard__mid">{played === 0 ? "Tournament" : `${played} played`}</span>
      <span class="duo-scoreboard__side duo-scoreboard__side--p2">
        <strong data-testid="wins-p2">{tally.p2}</strong> Blue
      </span>
      {played > 0 ? (
        <button type="button" class="duo-link" data-testid="scoreboard-reset" onClick={onReset}>
          Reset
        </button>
      ) : null}
    </section>
  );
}
