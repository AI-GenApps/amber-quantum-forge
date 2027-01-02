import type { Seat } from "@web-games/two-player-core";
import type { TrucoAction, TrucoView } from "@web-games/two-player-core/games/127-truco";
import type { MatchMode } from "@web-games/two-player-core/match";
import { fill } from "../../i18n";
import { DeckCard } from "../../kits/deck40/DeckCard";
import { cardName } from "../../kits/deck40/names";
import { dealText } from "../../kits/messages/deal";
import { sideName, sideText } from "../../shell/seats";
import { text } from "./messages";
import { envidoLine } from "./words";

interface Props {
  view: TrucoView;
  mode: MatchMode;
  enabled: boolean;
  submit(action: TrucoAction): boolean;
}

/** One hand's end: who took it, the envido with its cards, and the match score. */
export function Summary({ view, mode, enabled, submit }: Props) {
  const { result, envido, you, last } = view;
  const them: Seat = you === "p1" ? "p2" : "p1";
  const answer = last?.kind === "no" && last.word === "truco" ? last.seat : null;
  // Leaving, also by turning down the hand of eleven.
  const leaver = last?.kind === "leave" || (last?.kind === "no" && !last.word) ? last.seat : null;
  return (
    <div class="tr-summary" data-testid="tr-summary">
      <div class="tr-verdict" role="status">
        {leaver && <small>{sideText(mode, leaver, text.youLeft, text.left)}</small>}
        {answer && <small>{sideText(mode, answer, text.youRefused, text.refused)}</small>}
        {result && (
          <strong>
            {result.winner
              ? fill(sideText(mode, result.winner, text.youWonHand, text.wonHand), {
                  n: result.points,
                })
              : text.nobody}
          </strong>
        )}
      </div>
      {envido && (
        <div class="tr-shown">
          <p>{envidoLine(view, mode)}</p>
          {envido.cards.length > 0 && (
            <fieldset class="tr-shown__cards" aria-label={text.counting}>
              {envido.cards.map((id) => (
                <span key={id} role="img" aria-label={cardName(id, "spanish")}>
                  <DeckCard id={id} skin="spanish" />
                </span>
              ))}
            </fieldset>
          )}
        </div>
      )}
      <div class="tr-match">
        <small>{text.score}</small>
        {[you, them].map((seat) => (
          <p key={seat} data-seat={seat}>
            <span>{sideName(mode, seat)}</span>
            <strong>{view.scores[seat]}</strong>
          </p>
        ))}
      </div>
      {view.phase === "summary" && (
        <div class="tr-actions">
          {view.turn === you ? (
            <button
              type="button"
              class="duo-button duo-button--primary tr-button"
              data-testid="tr-next"
              disabled={!enabled}
              onClick={() => submit({ type: "next" })}
            >
              {text.nextHand}
            </button>
          ) : (
            <p class="tr-status">{fill(dealText.waiting, { name: sideName(mode, them) })}</p>
          )}
        </div>
      )}
    </div>
  );
}
