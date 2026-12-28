import { colors, players } from "@repo/duo-protocol/party";
import { jumpAt, squareCell } from "@web-games/two-player-core/games/67-snakes-ladders";
import type { Session } from "./session";

const name = (seat: number) => players[seat - 1];
export function Race({ session: s }: { session: Session }) {
  const b = s.board;
  if (!b) return <p>Getting the board…</p>;
  return (
    <>
      <strong role="status">
        {b.winner
          ? name(b.winner) + " wins!"
          : b.turn === s.me?.seat
            ? "Your turn"
            : name(b.turn) + " to roll"}{" "}
        {b.die ? " · Rolled " + b.die : ""}
      </strong>
      <div class="party-grid" data-move={b.move}>
        {Array.from({ length: 100 }, (_, i) => {
          const square = i + 1;
          const { row, col } = squareCell(square);
          const jump = jumpAt(square);
          return (
            <div
              key={square}
              style={{ gridRow: 10 - row, gridColumn: col + 1 }}
              data-jump={jump?.kind}
            >
              {square}
              {jump && (
                <small>
                  {jump.kind === "ladder" ? "↑" : "↓"}
                  {jump.to}
                </small>
              )}
              <span>
                {b.seats.map(
                  (seat, k) =>
                    b.positions[k] === square && (
                      <b key={seat} style={{ color: colors[seat - 1] }}>
                        {name(seat)?.slice(0, 1)}
                      </b>
                    ),
                )}
              </span>
            </div>
          );
        })}
      </div>
      {!b.winner && (
        <button
          type="button"
          class="duo-button duo-button--primary"
          disabled={!s.connected || b.turn !== s.me?.seat || s.roster?.phase !== "playing"}
          onClick={() => s.roll()}
        >
          Roll
        </button>
      )}
    </>
  );
}
