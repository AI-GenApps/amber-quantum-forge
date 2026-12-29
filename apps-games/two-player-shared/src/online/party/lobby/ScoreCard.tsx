import { players } from "@repo/duo-protocol/party";
import { useServices } from "../../../shell/services";
import { displayName, type LobbyData, outcome, type RoomPlayer, ranked } from "./data";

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
      <bdi title={displayName(p)}>{p.id === you ? "You" : displayName(p)}</bdi>
      {p.id === you && <span class="sr-only">{displayName(p)}</span>}
    </div>
  );
  return (
    <section class="room-card" aria-label="Room scores">
      {pair && mine && other ? (
        <div class="room-pair">
          {person(mine)}
          <div class="room-score">
            {scored ? (
              <>
                <strong>
                  {pair.wins[first]} – {pair.wins[1 - first]}
                </strong>
                <small>
                  {pair.draws} {pair.draws === 1 ? "draw" : "draws"}
                </small>
              </>
            ) : (
              <strong class="room-vs">vs</strong>
            )}
          </div>
          {person(other)}
        </div>
      ) : (
        <ol class="room-ranking" aria-label="Players ranked by wins">
          {ranked(data).map((p) => (
            <li key={p.id} data-seat={p.seat}>
              <Avatar player={p} />
              <bdi title={displayName(p)}>{p.id === you ? "You" : displayName(p)}</bdi>
              {p.id === you && <span class="sr-only">{displayName(p)}</span>}
              {last && (
                <strong>
                  {p.totals.wins} {p.totals.wins === 1 ? "win" : "wins"}
                </strong>
              )}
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
              Last · <bdi>{outcome(last, data, you)}</bdi> · {game(last.game)}
            </span>
            <button type="button" class="duo-link" onClick={history}>
              See history
            </button>
          </div>
        </>
      ) : (
        <div class="room-empty">
          {data.lastPlayedAt ? "No confirmed games yet" : "Your first game starts here"}
        </div>
      )}
    </section>
  );
}
export function History({ data, you }: Props) {
  const game = useGameName();
  return (
    <ol class="room-history" aria-label="Last five games, newest first">
      {data.recent.map((result, index) => (
        <li key={index}>
          <strong>{game(result.game)}</strong>
          <bdi>{outcome(result, data, you)}</bdi>
        </li>
      ))}
    </ol>
  );
}
