import { type Choice, choice, type LobbyData, type Result } from "@repo/duo-protocol/party";
import { useEffect, useRef, useState } from "preact/hooks";
import { useServices } from "../../../shell/services";
import { roomDate } from "../roomNotices";
import type { SavedRoom } from "../savedRoom";
import { outcome } from "./data";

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
  const [filter, setFilter] = useState<Choice>();
  const [pair, setPair] = useState(!!data.headToHead);
  const [results, set] = useState<Result[]>([]);
  const [next, more] = useState<number | null>(null);
  const [state, status] = useState<"loading" | "ready" | "retry">("loading");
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
    let active = true;
    status("loading");
    if (!page.before) {
      set([]);
      more(null);
    }
    const timeout = setTimeout(() => status("retry"), 9000);
    room.history(pair ? "pair" : "room", filter, page.before, (response) => {
      if (!active) return;
      clearTimeout(timeout);
      set((old) => (page.before ? [...old, ...response.results] : response.results));
      more(response.nextBefore);
      status("ready");
    });
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [filter, pair, page, room]);
  return (
    <>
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
      <ol class="room-history" aria-label="Games, newest first">
        {results.map((r) => (
          <li key={r.ordinal}>
            <div>
              <strong>{games.find((g) => g.slug === r.game)?.name ?? r.game}</strong>
              <br />
              <small>{roomDate(r.finishedAt)}</small>
            </div>
            <bdi>{r.status === "pending" ? "Waiting for confirmation" : outcome(r, data, you)}</bdi>
          </li>
        ))}
      </ol>
      {state === "loading" ? (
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
  );
}
