import type { Profile } from "@repo/duo-protocol";
import { colors, players } from "@repo/duo-protocol/party";
import { fill } from "../../i18n";
import { seatWords } from "../messages/seats";
import { partyText } from "./messages/party";

import "./stage.css";

export interface Player {
  role?: number;
  seat: number;
  profile?: Profile | undefined;
  status?: string | undefined;
  away?: boolean | undefined;
  score?: number | undefined;
  mine: boolean;
  turn: boolean;
}
export function playerName(p: Pick<Player, "profile" | "seat">) {
  return p.profile?.name && p.profile.name !== "Player"
    ? p.profile.name
    : seatWords.names[p.seat - 1];
}
export function Bars({
  people,
  title,
  open,
  attention,
  snakes = false,
}: {
  people: Player[];
  title?: string | undefined;
  open?: () => void;
  attention?: boolean;
  snakes?: boolean;
}) {
  return (
    <div class="stage-bar" data-many={people.length > 1}>
      {title && <b class="contest-title">{title}</b>}
      {people.map((p) => {
        const { seat, mine, profile, turn, status, score, away } = p;
        const name = playerName(p);
        const color = snakes
          ? colors[seat - 1]
          : (p.role ?? seat) === 1
            ? "var(--mark-one,var(--duo-red))"
            : people.length === 1 || seat === 2
              ? "var(--mark-two,var(--duo-blue))"
              : "var(--p" + seat + ", " + colors[seat - 1] + ")";
        return (
          <div
            key={seat}
            class="stage-player"
            data-status={status}
            data-seat={seat}
            data-away={away || undefined}
            data-me={mine}
            style={{ "--side": color }}
          >
            <span class="stage-avatar" aria-hidden="true">
              {profile?.name && profile.name !== "Player"
                ? profile.avatar
                : players[seat - 1]?.slice(0, 1)}
            </span>
            <div class="stage-label">
              <b>{mine ? partyText.you : name}</b>
              <small>{status}</small>
            </div>
            {score !== undefined && <strong class="stage-score">{score}</strong>}
            {turn && (
              <span
                role="status"
                class="stage-turn"
                aria-label={mine ? partyText.yourTurn : fill(partyText.turnOf, { name: name! })}
              >
                {mine
                  ? partyText.yourTurn
                  : people.length > 1
                    ? partyText.turn
                    : partyText.theirTurn}
              </span>
            )}
          </div>
        );
      })}
      {open && (
        <button
          class="stage-menu"
          type="button"
          aria-label={partyText.gameMenu}
          aria-description={partyText.menuHint}
          data-attention={attention || undefined}
          onClick={open}
        >
          ☰ {partyText.menu}
          <small>{partyText.changeGame}</small>
        </button>
      )}
    </div>
  );
}
