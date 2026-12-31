import { Suspense } from "preact/compat";
import { useState } from "preact/hooks";
import { Thumbnail } from "../../shell/GameTiles";
import { useServices } from "../../shell/services";
import { GameMenu } from "./GameMenu";
import { displayName } from "./lobby/data";
import { Requests } from "./Requests";
import { Spectator } from "./Spectator";
import type { Session } from "./session";

export function Watcher({ session: s, leave }: { session: Session; leave: () => void }) {
  const { games } = useServices();
  const [menu, show] = useState(false);
  const r = s.savedRoom?.roster,
    data = s.savedRoom?.current;
  const line = r?.lineup;
  if (!r || !line || !data) return null;
  const game = games.find((g) => g.slug === r.selected);
  const name = (id: string) => displayName(data.players.find((p) => p.id === id)!);
  const turn = s.players.find((m) => m.seat === line.turn);
  const index = line.waiting
    .filter((id) => r.members.some((m) => m.id === id && m.online))
    .indexOf(r.you);
  const change = s.savedRoom?.change;
  const status =
    r.phase === "playing"
      ? turn
        ? name(turn.id) + "’s turn"
        : "Playing"
      : r.phase === "paused"
        ? "Paused"
        : r.phase === "result"
          ? "Game over"
          : "Getting ready";
  return (
    <section class="duo-online party room-watch">
      <header>
        <strong>Watching</strong>
        <button class="duo-button" type="button" aria-label="Game menu" onClick={() => show(true)}>
          Menu
        </button>
      </header>
      <main class="room-watching">
        {r.screen ? (
          <Suspense fallback={null}>
            <Spectator names={line.players.map(name)} board={r.screen} />
          </Suspense>
        ) : (
          game && <Thumbnail game={game} eager />
        )}
        <h1>{game?.name}</h1>
        <strong>{line.players.map(name).join(" vs ")}</strong>
        {line.scores && <strong>{line.scores.join(" – ")}</strong>}
        <p role="status">{s.error || (s.retrying ? "Reconnecting…" : status)}</p>
        <strong>{index === 0 ? "You’re next" : "You’re #" + (index + 1) + " in line"}</strong>
        <button
          class="duo-button"
          type="button"
          onClick={() => {
            s.browsing = true;
            s.refresh();
          }}
        >
          Room lobby
        </button>
      </main>
      {(menu || (s.host && change && !change.declined)) && (
        <GameMenu
          session={s}
          leave={leave}
          title={game?.name ?? "Room"}
          back={() => show(false)}
          active={!!r.matchId}
        >
          {null}
        </GameMenu>
      )}
      <Requests session={s} menu={menu} />
    </section>
  );
}
