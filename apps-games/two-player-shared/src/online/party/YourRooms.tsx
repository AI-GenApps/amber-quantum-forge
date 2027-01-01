import { useEffect, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { useServices } from "../../shell/services";
import { palette } from "../Options";
import { displayName, lobbySeats } from "./lobby/data";
import { partyText } from "./messages/party";
import { forgetRoom, type RoomKey, rooms } from "./remembered";
import { type Entry, lookup, pageSize } from "./roomList";
import "./yourRooms.css";

function lastPlayed(at: number | null) {
  if (at === null) return partyText.noGames;
  const now = new Date();
  const day = 86400000;
  const days = Math.floor(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(new Date(at).getFullYear(), new Date(at).getMonth(), new Date(at).getDate())) /
      day,
  );
  return days <= 0
    ? partyText.today
    : days === 1
      ? partyText.yesterday
      : plural(partyText.daysAgo, days);
}
export function YourRooms() {
  const { router, games } = useServices();
  const [keys] = useState(() => rooms(true));
  const [count, more] = useState(pageSize);
  const [list, update] = useState<Entry[]>(() => keys.map((key) => ({ key, status: "loading" })));
  const [controller] = useState(() => new AbortController());
  async function refresh(key: RoomKey) {
    const entry = await lookup(key, true);
    if (!controller.signal.aborted)
      update((old) =>
        old
          .map((e) => (e.key === key ? entry : e))
          .sort((a, b) => (b.data?.lastPlayedAt ?? 0) - (a.data?.lastPlayedAt ?? 0)),
      );
  }
  useEffect(() => {
    const queue = keys.filter((k) => k.joining === undefined).slice(count - pageSize, count);
    if (count === pageSize) queue.push(...keys.filter((k) => k.joining !== undefined));
    async function load() {
      while (queue.length && !controller.signal.aborted) {
        const key = queue.shift();
        if (key) await refresh(key);
      }
    }
    for (let i = 0; i < 3; i++) void load();
  }, [controller, count]);
  useEffect(() => () => controller.abort(), [controller]);
  if (!list.some((e) => e.key.joining === undefined)) return null;
  return (
    <section class="your-rooms" aria-label={partyText.yourRooms}>
      <h3>{partyText.yourRooms}</h3>
      <ul>
        {list
          .filter((e) => e.key.joining === undefined)
          .slice(0, count)
          .map(({ key, data, status, unfinished, turn, openAs }) => {
            const others = data ? lobbySeats(data).players.filter((p) => p.id !== key.member) : [];
            const name =
              data?.settings?.name || others.map(displayName).join(", ") || partyText.newRoom;
            const me = data?.players.find((p) => p.id === key.member);
            const pair = data?.headToHead;
            const first = pair?.playerIds[0] === key.member ? 0 : 1;
            const wins = pair?.wins[first] ?? me?.totals.wins ?? 0;
            const against = pair?.wins[1 - first] ?? 0;
            const score = data?.headToHead
              ? fill(
                  wins === against
                    ? partyText.tied
                    : wins > against
                      ? partyText.youLead
                      : partyText.youTrail,
                  { a: wins, b: against },
                )
              : plural(partyText.winCount, wins);
            return (
              <li key={key.room + key.member}>
                {data ? (
                  <button
                    type="button"
                    class="your-open"
                    onClick={() =>
                      router.push("party", {
                        resume: true,
                        roomId: key.room,
                        memberId: openAs ?? key.member,
                      })
                    }
                  >
                    <span
                      class="phone-avatar"
                      style={{
                        background: data.settings.color
                          ? palette[data.settings.color]
                          : "var(--duo-blue)",
                      }}
                      aria-hidden="true"
                    >
                      {data.settings.avatar ??
                        (data.settings.color ? "★" : (others[0]?.profile.avatar ?? "★"))}
                    </span>
                    <span class="your-room-name">
                      <bdi title={name}>{name}</bdi>
                      <small>
                        {data.lastPlayedAt !== null && score + " · "}
                        {lastPlayed(data.lastPlayedAt)}
                      </small>
                      {unfinished && (
                        <small class="your-turn">
                          {fill(
                            turn === me?.seat ? partyText.unfinishedTurn : partyText.unfinished,
                            { game: games.find((g) => g.slug === unfinished)?.name ?? unfinished },
                          )}
                        </small>
                      )}
                    </span>
                    <strong>{partyText.open}</strong>
                  </button>
                ) : (
                  <div class="your-missing">
                    <span>
                      {status === "gone"
                        ? partyText.goneRoom
                        : status === "loading"
                          ? partyText.checkingRoom
                          : partyText.unreachableRoom}
                    </span>
                    {status === "gone" ? (
                      <button
                        type="button"
                        class="duo-link"
                        onClick={() => {
                          if (forgetRoom(key.room, key.member))
                            update((old) => old.filter((e) => e.key !== key));
                        }}
                      >
                        {partyText.forget}
                      </button>
                    ) : status === "offline" ? (
                      <button class="duo-link" type="button" onClick={() => void refresh(key)}>
                        {partyText.retry}
                      </button>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
      </ul>
      {keys.filter((k) => k.joining === undefined).length > count && (
        <button type="button" class="duo-link" onClick={() => more(count + pageSize)}>
          {partyText.showMore}
        </button>
      )}
    </section>
  );
}
