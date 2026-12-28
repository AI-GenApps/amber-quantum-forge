import { seatName } from "../shell/seats";
import { useServices } from "../shell/services";
import type { Lobby } from "./lobby";
import { Roster } from "./Roster";
export function RoomControls({ room: l, back }: { room: Lobby; back?: () => void }) {
  const { games } = useServices();
  const game = games.find((g) => g.slug === l.game);
  return (
    <>
      <h1>{game?.name}</h1>
      {l.peer.diagnostics && <p data-testid="diagnostics">{l.peer.diagnostics.summary()}</p>}
      {l.paused && <strong>Game paused</strong>}
      {l.result && <strong>{l.result}</strong>}
      {!back && <Roster room={l} />}
      <p>
        You’re {seatName(l.host ? "p1" : "p2")} · {l.theirs ? "Friend ready" : "Friend connected"}
      </p>
      <button
        type="button"
        class="duo-button duo-button--primary"
        disabled={l.mine}
        onClick={() => l.ready()}
      >
        {l.mine ? "Waiting for friend…" : l.paused ? "Resume" : l.result ? "Rematch" : "Ready"}
      </button>
      <details>
        <summary>How to play</summary>
        <p>{game?.steps?.join(" ") ?? game?.rules}</p>
      </details>
      <div class="phone-tools">
        {l.host && l.paused && (
          <button type="button" class="duo-button" onClick={() => l.select(l.game)}>
            Restart
          </button>
        )}
        <button type="button" class="duo-button" onClick={back ?? (() => l.browse())}>
          {l.paused ? "Leave match" : "Choose another game"}
        </button>
      </div>
      {l.host && !l.paused && l.games.length > 1 && (
        <select
          aria-label="Choose game"
          class="duo-button"
          value={l.game ?? ""}
          onChange={(e) => {
            const selected = l.games.find((g) => g === e.currentTarget.value);
            if (selected) l.select(selected);
          }}
        >
          {l.games.map((slug) => (
            <option key={slug} value={slug}>
              {games.find((g) => g.slug === slug)?.name}
            </option>
          ))}
        </select>
      )}
    </>
  );
}
