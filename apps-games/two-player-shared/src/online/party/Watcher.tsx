import { Suspense } from "preact/compat";
import { useState } from "preact/hooks";
import { fill } from "../../i18n";
import { Thumbnail } from "../../shell/GameTiles";
import { useServices } from "../../shell/services";
import { GameMenu } from "./GameMenu";
import { displayName, lobbySeats } from "./lobby/data";
import { partyText } from "./messages/party";
import { Requests } from "./Requests";
import { Spectator } from "./Spectator";
import type { Session } from "./session";

export function Watcher({ session: s, leave }: { session: Session; leave: () => void }) {
  const { games } = useServices();
  const [menu, show] = useState(false);
  const r = s.savedRoom?.roster,
    data = s.savedRoom?.current && lobbySeats(s.savedRoom.current);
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
        ? fill(partyText.turnOf, { name: name(turn.id) })
        : partyText.playing
      : r.phase === "paused"
        ? partyText.paused
        : r.phase === "result"
          ? partyText.gameOver
          : partyText.starting;
  return (
    <section class="duo-online party room-watch">
      <header>
        <strong>{partyText.watching}</strong>
        <button
          class="duo-button"
          type="button"
          aria-label={partyText.gameMenu}
          onClick={() => show(true)}
        >
          {partyText.menu}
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
        <strong>{line.players.map(name).join(partyText.versus)}</strong>
        {line.scores && <strong>{line.scores.join(" – ")}</strong>}
        <p role="status">{s.error || (s.retrying ? partyText.reconnecting : status)}</p>
        <strong>
          {index === 0 ? partyText.youNext : fill(partyText.youInLine, { n: index + 1 })}
        </strong>
        <button
          class="duo-button"
          type="button"
          onClick={() => {
            s.browsing = true;
            s.refresh();
          }}
        >
          {partyText.roomLobby}
        </button>
      </main>
      {(menu || (s.host && change && !change.declined)) && (
        <GameMenu
          session={s}
          leave={leave}
          title={game?.name ?? partyText.room}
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
