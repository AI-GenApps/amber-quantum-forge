import type { Choice, LobbyData } from "@repo/duo-protocol/party";
import { useEffect, useState } from "preact/hooks";
import { useServices } from "../../../shell/services";
import type { GameScores, SavedRoom } from "../savedRoom";
import { displayName } from "./data";

import { cacheReads } from "./scoreReads";

const readScores = cacheReads<GameScores>();
export function ByGame({
  room,
  data,
  you,
  pair,
  filter,
  version,
}: {
  room: SavedRoom;
  data: LobbyData;
  you: string;
  pair: boolean;
  version: string;
  filter: Choice | undefined;
}) {
  const { games } = useServices();
  const [scores, set] = useState<GameScores>();
  const [retry, again] = useState(0);
  const [state, status] = useState("loading");
  useEffect(() => {
    set(undefined);
    const scope = pair ? "pair" : "room";
    return readScores(room, version, scope, (accept) => room.byGame(scope, accept), set, status);
  }, [room, pair, retry, version]);
  if (state === "limited") return <p role="status">Try again in a moment</p>;
  if (state === "retry")
    return (
      <button class="duo-button" type="button" onClick={() => again(retry + 1)}>
        Retry scores
      </button>
    );
  if (!scores) return <p role="status">Loading scores…</p>;
  const rows = scores.games.filter((g) => !filter || g.game === filter);
  if (!rows.length) return <p role="status">No confirmed scores yet.</p>;
  const players = [...data.players].sort((a, b) => Number(b.id === you) - Number(a.id === you));
  return (
    <ol class="room-history game-scores" aria-label="Scores by game">
      {rows.map((row) => (
        <li key={row.game} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)" }}>
          <strong>{games.find((g) => g.slug === row.game)?.name ?? row.game}</strong>
          {players.map((p) => {
            const wins = row.wins[scores.players.indexOf(p.id)] ?? 0;
            return (
              <div key={p.id} class="room-heading">
                <bdi>{p.id === you ? "You" : displayName(p)}</bdi>
                <b>
                  {wins} {wins === 1 ? "win" : "wins"}
                </b>
              </div>
            );
          })}
          {!pair &&
            row.formerWins?.map((wins, index) => (
              <div class="room-heading" key={"former-" + index}>
                <bdi>Former player</bdi>
                <b>
                  {wins} {wins === 1 ? "win" : "wins"}
                </b>
              </div>
            ))}
          {pair && (
            <small>
              {row.draws} {row.draws === 1 ? "draw" : "draws"}
            </small>
          )}
        </li>
      ))}
    </ol>
  );
}
