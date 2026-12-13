import { Button, Screen } from "@web-games/kit";
import {
  addDays,
  dateFromUtcMs,
  formatDate,
  VARIANT_IDS,
  type VariantId,
} from "@web-games/solitaire-core";
import { useEffect, useState } from "preact/hooks";
import { useEnv } from "../../app/AppContext";
import { ScreenHeader } from "../../components/ScreenHeader";
import { Segmented } from "../../components/Segmented";
import { VARIANT_NAMES } from "../../copy";
import { formatTime } from "../../game/engine";
import { useSignalValue } from "../hooks";
import { ApiError } from "../net/http";
import { resultKey } from "../outbox";
import type { BoardView } from "../service";
import type { WireLeaderboardEntry } from "../wire";

type Load =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly view: BoardView }
  | { readonly status: "offline" }
  | { readonly status: "error"; readonly code: string };

function Row({ entry }: { readonly entry: WireLeaderboardEntry }) {
  return (
    <li class={entry.you ? "board-row board-row--you" : "board-row"} data-testid="board-row">
      <span class="board-rank">{entry.rank}</span>
      <span class="board-name">
        {entry.displayName}
        {entry.you ? " (you)" : ""}
      </span>
      <span class="board-moves">{entry.moves} moves</span>
      <span class="board-time">{formatTime(entry.timeMs / 1000)}</span>
    </li>
  );
}

function Own({ variant, date }: { readonly variant: VariantId; readonly date: string }) {
  const { online } = useEnv();
  const outbox = useSignalValue(online.outbox.state);
  const key = resultKey(date, variant);
  const queued = outbox.queued.some((row) => resultKey(row.date, row.variant) === key);
  if (!queued) return null;
  return (
    <div class="panel" data-testid="board-queued">
      <p>
        {outbox.phase === "offline" || outbox.phase === "error"
          ? "Your result is saved and will be sent when the connection is back."
          : "Sending your result..."}
      </p>
      <Button variant="secondary" onClick={() => void online.outbox.flush()}>
        Send now
      </Button>
    </div>
  );
}

export function LeaderboardScreen({
  variant: initialVariant,
  date: initialDate,
}: {
  readonly variant: VariantId | undefined;
  readonly date: string | undefined;
}) {
  const env = useEnv();
  const { online } = env;
  const account = useSignalValue(online.account.state);
  const today = dateFromUtcMs(env.now());
  const days = [formatDate(today), formatDate(addDays(today, -1))];
  const [variant, setVariant] = useState<VariantId>(
    initialVariant ?? env.profile.get().settings.lastVariant,
  );
  const [date, setDate] = useState(
    initialDate !== undefined && days.includes(initialDate) ? initialDate : (days[0] as string),
  );
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [tries, setTries] = useState(0);
  const enabled = online.configured && account.kind !== null;
  // A result that was just sent changes the list: load it again.
  const sent = Object.keys(useSignalValue(online.outbox.state).sent).length;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tries` re-runs the load on Retry, `sent` after a result went out
  useEffect(() => {
    if (!enabled) return undefined;
    let current = true;
    setLoad({ status: "loading" });
    online
      .leaderboard(variant, date)
      .then((view) => current && setLoad({ status: "ready", view }))
      .catch((error: unknown) => {
        if (!current) return;
        if (error instanceof ApiError && error.isNetwork) setLoad({ status: "offline" });
        else setLoad({ status: "error", code: error instanceof ApiError ? error.code : "error" });
      });
    return () => {
      current = false;
    };
  }, [enabled, online, variant, date, tries, sent]);

  return (
    <Screen name="leaderboard" class="page">
      <ScreenHeader title="Daily leaderboard" />
      <div class="page-body">
        {!online.configured ? (
          <section class="panel" data-testid="online-unavailable">
            <p>Leaderboards need online features, which are not available in this version.</p>
          </section>
        ) : !enabled ? (
          <section class="panel" data-testid="board-off">
            <p>Turn on online features to see the daily leaderboards and add your results.</p>
            <Button variant="primary" onClick={() => env.router.push("account")}>
              Open the online account
            </Button>
          </section>
        ) : (
          <>
            <Segmented
              label="Game"
              name="board-variant"
              value={variant}
              onChange={setVariant}
              options={VARIANT_IDS.map((id) => ({ id, label: VARIANT_NAMES[id] }))}
            />
            <Segmented
              label="Day"
              name="board-day"
              value={date}
              onChange={setDate}
              options={days.map((id, index) => ({
                id,
                label: index === 0 ? "Today" : "Yesterday",
                hint: id,
              }))}
            />
            <Own variant={variant} date={date} />
            {load.status === "loading" ? (
              <p class="muted" role="status" data-testid="board-loading">
                Loading...
              </p>
            ) : load.status === "offline" ? (
              <section class="panel" data-testid="board-offline">
                <p>
                  You are offline. The leaderboard needs a connection; the game itself does not.
                </p>
                <Button variant="secondary" onClick={() => setTries(tries + 1)}>
                  Try again
                </Button>
              </section>
            ) : load.status === "error" ? (
              <section class="panel" data-testid="board-error">
                <p>The leaderboard could not be loaded ({load.code}).</p>
                <Button variant="secondary" onClick={() => setTries(tries + 1)}>
                  Try again
                </Button>
              </section>
            ) : (
              <Board view={load.view} />
            )}
          </>
        )}
      </div>
    </Screen>
  );
}

function Board({ view }: { readonly view: BoardView }) {
  const { board } = view;
  const inList = board.you !== null && board.entries.some((entry) => entry.you);
  return (
    <section class="panel" data-testid="board" aria-label="Leaderboard">
      {view.stale ? (
        <p class="muted" data-testid="board-stale">
          Offline: showing the last list you loaded.
        </p>
      ) : null}
      <h2>
        {VARIANT_NAMES[board.variant]} · {board.date}
      </h2>
      <p class="muted" data-testid="board-total">
        {board.total} {board.total === 1 ? "player" : "players"}. Ranked by fewest moves, then time.
      </p>
      {board.entries.length === 0 ? (
        <p data-testid="board-empty">No results yet. Be the first to solve today's deal.</p>
      ) : (
        <ol class="board-list">
          {board.entries.map((entry) => (
            <Row key={entry.rank} entry={entry} />
          ))}
        </ol>
      )}
      {board.you !== null && !inList ? (
        <ol class="board-list board-list--you" data-testid="board-you">
          <Row entry={board.you} />
        </ol>
      ) : null}
      {board.you === null && board.total > 0 ? (
        <p class="muted" data-testid="board-no-rank">
          You have no result on this list yet.
        </p>
      ) : null}
    </section>
  );
}
