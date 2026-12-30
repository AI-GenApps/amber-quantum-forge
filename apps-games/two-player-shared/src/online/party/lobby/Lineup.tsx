import { useState } from "preact/hooks";
import type { Session } from "../session";
import { displayName } from "./data";
import { RoomSheet } from "./RoomSheet";

export function Lineup({ session: s }: { session: Session }) {
  const [picked, set] = useState<string[] | null>(null);
  const r = s.savedRoom?.roster,
    data = s.savedRoom?.current;
  const line = r?.lineup;
  if (!line || !r || !data) return null;
  const name = (id: string) =>
    id === r.you ? "You" : displayName(data.players.find((p) => p.id === id)!);
  const online = (id: string) => r.members.some((m) => m.id === id && m.online);
  return (
    <section class="room-card room-line" aria-label="Two-player games">
      <strong>
        {r.selected ? "Playing" : "Up next"} · {line.players.map(name).join(" vs ")}
      </strong>
      <div>
        In line · {line.waiting.map((id) => name(id) + (online(id) ? "" : " (away)")).join(", ")}
      </div>
      {s.host && !r.selected && (
        <button class="duo-link" type="button" onClick={() => set([])}>
          Choose players
        </button>
      )}
      {picked && (
        <RoomSheet dismiss="Cancel" title="Choose two players" close={() => set(null)}>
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
            Done
          </button>
        </RoomSheet>
      )}
    </section>
  );
}
