import { type Choice, choice, type LobbyData, type Result } from "@repo/duo-protocol/party";
import { Suspense } from "preact/compat";
import { useEffect, useRef, useState } from "preact/hooks";
import { lazy } from "../../../i18n/lazy";
import { useServices } from "../../../shell/services";
import { roomDate } from "../roomNotices";
import type { SavedRoom } from "../savedRoom";
import { outcome } from "./data";
import { lobbyText } from "./messages/lobby";

import { cacheReads } from "./scoreReads";

const readHistory = cacheReads<{ results: Result[]; nextBefore: number | null }>();
const ByGame = lazy(() => import("./ByGame").then((m) => ({ default: m.ByGame })));
export function SavedHistory({
  room,
  data,
  you,
}: {
  room: SavedRoom;
  data: LobbyData;
  you: string;
}) {
  const { games } = useServices();
  const supported = !!room.tools;
  const [byGame, view] = useState(false);
  const [filter, setFilter] = useState<Choice>();
  const [pair, setPair] = useState(!!data.headToHead);
  const [results, set] = useState<Result[]>([]);
  const [next, more] = useState<number | null>(null);
  const [state, status] = useState<"loading" | "ready" | "retry" | "limited">("loading");
  const [page, show] = useState<{ before?: number }>({});
  const last = [
    data.recent[0]?.matchId,
    room.historyVersion,
    ...data.players.map((p) => p.id),
  ].join(".");
  const latest = useRef(last);
  useEffect(() => {
    if (latest.current !== last) {
      const timer = setTimeout(() => {
        latest.current = last;
        if (!data.headToHead) setPair(false);
        show({});
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [last]);
  useEffect(() => {
    if (byGame && supported) return;
    if (!page.before) {
      set([]);
      more(null);
    }
    const scope = pair ? "pair" : "room";
    return readHistory(
      room,
      last,
      [scope, filter, page.before].join("."),
      (accept) => room.history(scope, filter, page.before, accept),
      (response) => {
        set((old) => (page.before ? [...old, ...response.results] : response.results));
        more(response.nextBefore);
      },
      status,
    );
  }, [filter, pair, page, room, byGame, supported]);
  return (
    <>
      {room.tools && (
        <fieldset
          class="room-filters"
          aria-label={lobbyText.scoreView}
          style={{ gridTemplateColumns: "1fr 1fr", border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          {[lobbyText.history, lobbyText.byGame].map((label, index) => (
            <button
              type="button"
              key={label}
              aria-pressed={byGame === !!index}
              onClick={() => {
                if (byGame === !!index) return;
                view(!!index);
                show({});
              }}
            >
              {label}
            </button>
          ))}
        </fieldset>
      )}
      <div class="room-filters">
        {data.headToHead && (
          <button
            type="button"
            aria-pressed={pair}
            onClick={() => {
              show({});
              setPair(!pair);
            }}
          >
            {pair ? lobbyText.justUs : lobbyText.wholeRoom}
          </button>
        )}
        <select
          aria-label={lobbyText.filterByGame}
          value={filter ?? ""}
          onChange={(e) => {
            show({});
            setFilter(choice.safeParse(e.currentTarget.value).data);
          }}
        >
          <option value="">{lobbyText.allGames}</option>
          {games
            .filter((g) => choice.safeParse(g.slug).success)
            .map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.name}
              </option>
            ))}
        </select>
      </div>
      {room.tools && (byGame || filter) && (
        <Suspense fallback={<p role="status">{lobbyText.loadingScores}</p>}>
          <ByGame
            key={last}
            room={room}
            version={last}
            data={data}
            you={you}
            pair={pair}
            filter={filter}
          />
        </Suspense>
      )}
      {(!room.tools || !byGame) && (
        <>
          <ol class="room-history" aria-label={lobbyText.newestFirst}>
            {results.map((r) => (
              <li key={r.ordinal}>
                <div>
                  <strong>{games.find((g) => g.slug === r.game)?.name ?? r.game}</strong>
                  <br />
                  <small>{roomDate(r.finishedAt)}</small>
                </div>
                <bdi>
                  {r.status === "pending" ? lobbyText.waitingConfirmation : outcome(r, data, you)}
                </bdi>
              </li>
            ))}
          </ol>
          {state === "limited" ? (
            <p role="status">{lobbyText.tryLater}</p>
          ) : state === "loading" ? (
            <p role="status">{lobbyText.loadingGames}</p>
          ) : state === "retry" ? (
            <button type="button" class="duo-button" onClick={() => show({ ...page })}>
              {lobbyText.retryHistory}
            </button>
          ) : next ? (
            <button type="button" class="duo-button" onClick={() => show({ before: next })}>
              {lobbyText.olderGames}
            </button>
          ) : !results.length ? (
            <p>{lobbyText.noGamesHere}</p>
          ) : null}
        </>
      )}
    </>
  );
}
