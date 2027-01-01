import { colors, players } from "@repo/duo-protocol/party";
import { jumpAt, squareCell } from "@web-games/two-player-core/games/67-snakes-ladders";
import { fill } from "../../i18n";
import { partyText } from "./messages/party";
import type { Session } from "./session";

export function Race({ session: s }: { session: Session }) {
  const b = s.board;
  const cards = s.savedRoom?.current?.players;
  if (!b) return <p>{partyText.gettingBoard}</p>;
  return (
    <div class="race">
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
                        {cards?.find((p) => p.seat === seat)?.profile.avatar ??
                          players[seat - 1]?.[0]}
                      </b>
                    ),
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div class="race-tools">
        <strong>{b.die ? fill(partyText.rolled, { n: b.die }) : partyText.rollToStart}</strong>
        {!b.winner && (
          <button
            type="button"
            class="duo-button duo-button--primary"
            disabled={!s.connected || b.turn !== s.me?.seat || s.roster?.phase !== "playing"}
            onClick={() => s.roll()}
          >
            {partyText.roll}
          </button>
        )}
      </div>
    </div>
  );
}
