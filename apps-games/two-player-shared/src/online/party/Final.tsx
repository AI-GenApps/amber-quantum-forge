import { Suspense } from "preact/compat";
import { fill } from "../../i18n";
import { Thumbnail } from "../../shell/GameTiles";
import { seatText } from "../../shell/messages/seats";
import { useServices } from "../../shell/services";
import { Board } from "../Board";
import { FriendName } from "../names";
import { paint } from "../paint";
import { shapes, stageStyle } from "../shape";
import { displayName, lobbySeats } from "./lobby/data";
import { partyText } from "./messages/party";
import { useMenuBack } from "./Sheet";
import { Spectator } from "./Spectator";
import type { Session } from "./session";
import { TableScreen } from "./TableScreen";

export function Final({
  session: s,
  final,
}: {
  session: Session;
  final: NonNullable<Session["final"]>;
}) {
  const { games } = useServices();
  const close = () => {
    delete s.final;
    s.refresh();
  };
  useMenuBack(close);
  const { result, match, table } = final;
  const game = games.find((g) => g.slug === result.game);
  const r = s.savedRoom?.roster;
  const data = s.savedRoom?.current && lobbySeats(s.savedRoom.current);
  const name = (id: string) => {
    const p = data?.players.find((m) => m.id === id);
    return p ? displayName(p) : partyText.formerPlayer;
  };
  const first = data?.players.find((m) => m.id === result.playerIds[0]);
  const rival = result.playerIds.find((id) => id !== r?.you);
  const next = r?.lineup?.players ?? r?.members.map((m) => m.id);
  const board = table || match || final.screen;
  return (
    <section
      class="duo-online party room-stage"
      style={stageStyle(result.game, 2)}
      data-shape={shapes[result.game]}
      data-game-id={result.game}
      data-paint={paint(result.game)}
    >
      <div class="room-finish">
        <strong>{game?.name}</strong>
        <h1 aria-live="polite">
          {result.winnerId
            ? result.winnerId === r?.you
              ? partyText.youWin
              : fill(partyText.nameWins, { name: name(result.winnerId) })
            : seatText.draw}
        </h1>
      </div>
      <main
        class={board ? "room-field" : "room-watching"}
        data-table={table?.game}
        data-move={table?.seq}
      >
        <FriendName.Provider value={rival ? name(rival) : undefined}>
          {final.screen ? (
            <Suspense fallback={null}>
              <Spectator names={result.playerIds.map(name)} board={final.screen} />
            </Suspense>
          ) : table && first ? (
            <TableScreen session={s} table={table} first={first.seat} />
          ) : match ? (
            <Board match={match} frozen />
          ) : (
            <>
              {game && <Thumbnail game={game} eager />}
              <strong>{result.playerIds.map(name).join(partyText.versus)}</strong>
            </>
          )}
        </FriendName.Provider>
      </main>
      <div class="room-finish">
        {next && next.length === 2 && (
          <strong>
            {fill(partyText.upNext, {
              names: next
                .map((id) => (id === r?.you ? partyText.you : name(id)))
                .join(partyText.versus),
            })}
          </strong>
        )}
        <button type="button" class="duo-button duo-button--primary" onClick={close}>
          {partyText.roomLobby}
        </button>
      </div>
    </section>
  );
}
