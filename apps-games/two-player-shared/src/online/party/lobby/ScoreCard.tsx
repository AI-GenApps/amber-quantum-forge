import { players } from "@repo/duo-protocol/party";
import { plural } from "../../../i18n/format";
import { rich } from "../../../i18n/rich";
import { useServices } from "../../../shell/services";
import { displayName, type LobbyData, outcome, type RoomPlayer, ranked } from "./data";
import { lobbyText } from "./messages/lobby";

type Props = { data: LobbyData; you: string };
function Avatar({ player }: { player: RoomPlayer }) {
  return (
    <span class="room-avatar" aria-hidden="true" data-color={player.seat}>
      {player.profile.name === "Player" ? players[player.seat - 1]?.[0] : player.profile.avatar}
    </span>
  );
}
function useGameName() {
  const { games } = useServices();
  return (slug: string) => games.find((g) => g.slug === slug)?.name ?? slug;
}
export function ScoreCard({ data, you, history }: Props & { history: () => void }) {
  const game = useGameName();
  const pair = data.headToHead;
  const last = data.recent[0];
  const mine = data.players.find((p) => p.id === you);
  const other = data.players.find((p) => p.id !== you);
  const first = pair?.playerIds[0] === you ? 0 : 1;
  const scored = pair && (pair.draws > 0 || pair.wins.some(Boolean));
  const person = (p: RoomPlayer) => (
    <div class="room-person" data-seat={p.seat}>
      <Avatar player={p} />
      <bdi title={displayName(p)}>{p.id === you ? lobbyText.you : displayName(p)}</bdi>
      {p.id === you && <span class="sr-only">{displayName(p)}</span>}
    </div>
  );
  return (
    <section class="room-card" aria-label={lobbyText.roomScores}>
      {pair && mine && other ? (
        <div class="room-pair">
          {person(mine)}
          <div class="room-score">
            {scored ? (
              <>
                <strong>
                  {pair.wins[first]} – {pair.wins[1 - first]}
                </strong>
                <small>{plural(lobbyText.draws, pair.draws)}</small>
              </>
            ) : (
              <strong class="room-vs">{lobbyText.vs}</strong>
            )}
          </div>
          {person(other)}
        </div>
      ) : (
        <ol class="room-ranking" aria-label={lobbyText.ranked}>
          {ranked(data).map((p) => (
            <li key={p.id} data-seat={p.seat}>
              <Avatar player={p} />
              <bdi title={displayName(p)}>{p.id === you ? lobbyText.you : displayName(p)}</bdi>
              {p.id === you && <span class="sr-only">{displayName(p)}</span>}
              {last && <strong>{plural(lobbyText.wins, p.totals.wins)}</strong>}
            </li>
          ))}
        </ol>
      )}
      {last ? (
        <>
          {pair && (
            <div class="room-dots" aria-hidden="true">
              {data.recent
                .slice(0, 5)
                .reverse()
                .map((result, i) => (
                  <i
                    key={i}
                    data-color={data.players.find((p) => p.id === result.winnerId)?.seat}
                  />
                ))}
            </div>
          )}
          <div class="room-last">
            <span>
              {rich(lobbyText.last, {
                outcome: <bdi>{outcome(last, data, you)}</bdi>,
                game: game(last.game),
              })}
            </span>
            <button type="button" class="duo-link" onClick={history}>
              {lobbyText.seeHistory}
            </button>
          </div>
        </>
      ) : (
        <div class="room-empty">
          {data.lastPlayedAt ? lobbyText.noConfirmed : lobbyText.firstStarts}
        </div>
      )}
    </section>
  );
}
export function History({ data, you }: Props) {
  const game = useGameName();
  return (
    <ol class="room-history" aria-label={lobbyText.lastFive}>
      {data.recent.map((result, index) => (
        <li key={index}>
          <strong>{game(result.game)}</strong>
          <bdi>{outcome(result, data, you)}</bdi>
        </li>
      ))}
    </ol>
  );
}
