import {
  countdownDigit,
  type MatchMode,
  type MatchState,
  type Seat,
} from "@web-games/two-player-core";
import { fill } from "../i18n";
import { matchText } from "./messages/match";
import { seatText } from "./messages/seats";
import { winText } from "./seats";

export { sideName } from "./seats";

const resultLabel = (mode: MatchMode, winner: Seat | "draw"): string =>
  winner === "draw" ? seatText.draw : winText(mode, winner);

/** Ticks after the countdown during which "Go!" shows. */
const GO_FLASH_TICKS = 40;

export interface SeatOverlayProps {
  action?: import("preact").ComponentChildren;
  seat: Seat;
  match: MatchState;
  /** True for the bot's seat: it shows results but no buttons. */
  isBot: boolean;
  onRematch(): void;
  onHome(): void;
  onResume(): void;
}

/** What one seat reads on top of the game: countdown, go, round and match results, pause. */
export function SeatOverlay({
  action,
  seat,
  match,
  isBot,
  onRematch,
  onHome,
  onResume,
}: SeatOverlayProps) {
  const { phase, mode } = match;
  if (match.paused) {
    return (
      <div class="duo-banner" data-testid={`overlay-${seat}`} data-kind="paused">
        <p class="duo-banner__title">{matchText.paused}</p>
        {isBot ? null : (
          <button
            type="button"
            class="duo-banner__button"
            data-testid={`resume-${seat}`}
            onClick={onResume}
          >
            {matchText.resume}
          </button>
        )}
      </div>
    );
  }
  if (phase === "countdown") {
    return (
      <div
        class="duo-banner duo-banner--clear"
        data-testid={`overlay-${seat}`}
        data-kind="countdown"
      >
        <p class="duo-banner__small">{fill(matchText.round, { n: match.round })}</p>
        <p class="duo-banner__digit">{countdownDigit(match)}</p>
      </div>
    );
  }
  if (phase === "playing" && match.playTicks < GO_FLASH_TICKS) {
    return (
      <div class="duo-banner duo-banner--clear" data-testid={`overlay-${seat}`} data-kind="go">
        <p class="duo-banner__digit">{matchText.go}</p>
      </div>
    );
  }
  if (phase === "round-end" && match.lastOutcome) {
    return (
      <div
        class="duo-banner duo-banner--clear"
        data-testid={`overlay-${seat}`}
        data-kind="round-end"
      >
        <p class="duo-banner__title">{resultLabel(mode, match.lastOutcome.winner)}</p>
        <p class="duo-banner__small">
          {match.final ? matchText.finalRound : fill(matchText.roundDone, { n: match.round })}
        </p>
      </div>
    );
  }
  if (phase === "match-end" && match.winner) {
    return (
      <div class="duo-banner" data-testid={`overlay-${seat}`} data-kind="match-end">
        {action}
        <p class="duo-banner__small">{matchText.over}</p>
        <p class="duo-banner__title">{resultLabel(mode, match.winner)}</p>
        <p class="duo-banner__score">
          {match.scores.p1} : {match.scores.p2}
        </p>
        {isBot ? null : (
          <div class="duo-banner__actions">
            <button
              type="button"
              class="duo-banner__button"
              data-testid={`rematch-${seat}`}
              onClick={onRematch}
            >
              {matchText.rematch}
            </button>
            <button
              type="button"
              class="duo-banner__button duo-banner__button--quiet"
              data-testid={`home-${seat}`}
              onClick={onHome}
            >
              {matchText.home}
            </button>
          </div>
        )}
      </div>
    );
  }
  return null;
}
