import { ordinal, RACERS } from "../game/racers";
import type { Results } from "../game/raceView";
import { MapCredit } from "./Credits";
import { formatTime } from "./format";
import { Panel } from "./Panel";
import type { Actions } from "./Screens";

const LEVEL = { easy: "Easy", medium: "Medium", hard: "Hard" };

export function ResultsPanel({ results, actions }: { results: Results; actions: Actions }) {
  const { next } = results;
  return (
    <Panel title="Results">
      <h2>{ordinal(results.place)} place</h2>
      <p>
        Time {formatTime(results.time)}
        {results.bestLap !== undefined && ` · Best lap ${formatTime(results.bestLap)}`}
      </p>
      <ol class="results">
        {results.rows.map((row) => (
          <li key={row.id} class={row.id === "player" ? "me" : ""}>
            <span class="dot" style={{ background: RACERS[row.id].color }} />
            <span class="name">
              {ordinal(row.place)} {row.name}
            </span>
            <span>
              {row.time === undefined
                ? "racing"
                : `${row.estimated ? "about " : ""}${formatTime(row.time)}`}
            </span>
          </li>
        ))}
      </ol>
      <div class="row">
        {next && (
          <button type="button" class="primary" onClick={() => actions.rematch(next)}>
            Try {LEVEL[next]}
          </button>
        )}
        <button type="button" class={next ? "" : "primary"} onClick={() => actions.rematch()}>
          Rematch
        </button>
      </div>
      <div class="row">
        <button type="button" onClick={() => actions.quit(true)}>
          Change level
        </button>
        <button type="button" onClick={() => actions.quit()}>
          Title
        </button>
      </div>
      <MapCredit />
    </Panel>
  );
}
