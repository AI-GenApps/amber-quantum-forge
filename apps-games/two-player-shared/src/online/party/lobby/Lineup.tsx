import { useState } from "preact/hooks";
import { fill } from "../../../i18n";
import type { Session } from "../session";
import { displayName, lobbySeats } from "./data";
import { lobbyText } from "./messages/lobby";
import { RoomSheet } from "./RoomSheet";

export function Lineup({ session: s }: { session: Session }) {
  const [picked, set] = useState<string[] | null>(null);
  const r = s.savedRoom?.roster,
    data = s.savedRoom?.current && lobbySeats(s.savedRoom.current);
  const line = r?.lineup;
  if (!line || !r || !data) return null;
  const name = (id: string) =>
    id === r.you ? lobbyText.you : displayName(data.players.find((p) => p.id === id)!);
  const online = (id: string) => r.members.some((m) => m.id === id && m.online);
  return (
    <section class="room-card room-line" aria-label={lobbyText.twoPlayerGames}>
      <strong>
        {fill(r.selected ? lobbyText.playingNames : lobbyText.upNext, {
          names: line.players.map(name).join(lobbyText.versus),
        })}
      </strong>
      <div>
        {fill(lobbyText.inLine, {
          names: line.waiting
            .map((id) => (online(id) ? name(id) : fill(lobbyText.nameAway, { name: name(id) })))
            .join(", "),
        })}
      </div>
      {s.host && !r.selected && (
        <button class="duo-link" type="button" onClick={() => set([])}>
          {lobbyText.choosePlayers}
        </button>
      )}
      {picked && (
        <RoomSheet dismiss={lobbyText.cancel} title={lobbyText.chooseTwo} close={() => set(null)}>
          {data.players.map(({ id }) => (
            <button
              type="button"
              key={id}
              class="duo-button"
              disabled={!online(id)}
              aria-pressed={picked.includes(id)}
              onClick={() =>
                set(
                  picked.includes(id) ? picked.filter((v) => v !== id) : [...picked.slice(-1), id],
                )
              }
            >
              {picked.includes(id) ? "✓ " : ""}
              {name(id)}
            </button>
          ))}
          <button
            type="button"
            class="duo-button duo-button--primary"
            disabled={picked.length !== 2 || !picked.every(online)}
            onClick={() => {
              s.savedRoom?.update({
                type: "pickPlayers",
                players: picked,
                revision: r.revision,
                generation: r.generation,
              });
              set(null);
            }}
          >
            {lobbyText.done}
          </button>
        </RoomSheet>
      )}
    </section>
  );
}
