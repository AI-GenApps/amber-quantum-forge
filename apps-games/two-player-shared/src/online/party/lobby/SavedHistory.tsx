import { type Choice, choice, type LobbyData, type Result } from "@repo/duo-protocol/party";
import { lazy, Suspense } from "preact/compat";
import { useEffect, useRef, useState } from "preact/hooks";
import { useServices } from "../../../shell/services";
import { roomDate } from "../roomNotices";
import type { SavedRoom } from "../savedRoom";
import { outcome } from "./data";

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
          aria-label="Score view"
          style={{ gridTemplateColumns: "1fr 1fr", border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          {["History", "By game"].map((label, index) => (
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
            {pair ? "Just us" : "Whole room"}
          </button>
        )}
        <select
          aria-label="Filter by game"
          value={filter ?? ""}
          onChange={(e) => {
            show({});
            setFilter(choice.safeParse(e.currentTarget.value).data);
          }}
        >
          <option value="">All games</option>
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
        <Suspense fallback={<p role="status">Loading scores…</p>}>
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
          <ol class="room-history" aria-label="Games, newest first">
            {results.map((r) => (
              <li key={r.ordinal}>
                <div>
                  <strong>{games.find((g) => g.slug === r.game)?.name ?? r.game}</strong>
                  <br />
                  <small>{roomDate(r.finishedAt)}</small>
                </div>
                <bdi>
                  {r.status === "pending" ? "Waiting for confirmation" : outcome(r, data, you)}
                </bdi>
              </li>
            ))}
          </ol>
          {state === "limited" ? (
            <p role="status">Try again in a moment</p>
          ) : state === "loading" ? (
            <p role="status">Loading games…</p>
          ) : state === "retry" ? (
            <button type="button" class="duo-button" onClick={() => show({ ...page })}>
              Retry history
            </button>
          ) : next ? (
            <button type="button" class="duo-button" onClick={() => show({ before: next })}>
              Older games
            </button>
          ) : !results.length ? (
            <p>No games here yet.</p>
          ) : null}
        </>
      )}
    </>
  );
}
