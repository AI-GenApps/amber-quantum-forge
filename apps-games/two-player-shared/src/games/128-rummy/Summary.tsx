import type { Seat } from "@web-games/two-player-core";
import {
  type RummyAction,
  type RummyView,
  total,
} from "@web-games/two-player-core/games/128-rummy";
import type { MatchMode } from "@web-games/two-player-core/match";
import { fill } from "../../i18n";
import { DeckCard } from "../../kits/deck40/DeckCard";
import { cardName } from "../../kits/deck40/names";
import { dealText } from "../../kits/messages/deal";
import { sideName, sideText } from "../../shell/seats";
import { Hand } from "./Hand";
import { text } from "./messages";
import { skin } from "./skin";

interface Props {
  view: RummyView;
  mode: MatchMode;
  enabled: boolean;
  submit(action: RummyAction): boolean;
}

/** One deal's end: both hands as they were counted, and what each lost. */
export function Summary({ view, mode, enabled, submit }: Props) {
  const { result, you, scores } = view;
  if (!result) return null;
  const them: Seat = you === "p1" ? "p2" : "p1";
  const { closer, kind } = result;
  const face = (id: number, added = false) => (
    <span key={id} class="rm-slot" role="img" aria-label={cardName(id, skin())}>
      <span class="rm-face" data-card-face={id}>
        <DeckCard id={id} skin={skin()} />
        {added && <b aria-hidden="true">+</b>}
      </span>
    </span>
  );
  return (
    <div class="rm-summary" data-testid="rm-summary">
      <div class="rm-verdict" role="status">
        <strong>
          {kind === "run" && closer
            ? fill(sideText(mode, closer, text.youBig, text.big), { name: sideName(mode, closer) })
            : closer
              ? sideText(mode, closer, text.youClosed, text.closed)
              : text.empty}
        </strong>
        {kind === "seven" && <small>{text.seven}</small>}
      </div>
      {[them, you].map((seat) => {
        const laid = seat !== closer ? result.laid : [];
        const change = result.change[seat];
        return (
          <section key={seat} class="rm-counted" data-seat={seat} data-testid={`rm-hand-${seat}`}>
            <p>
              <strong>{sideName(mode, seat)}</strong>
              <span class="rm-change">{change > 0 ? `+${change}` : change}</span>
            </p>
            <div class="rm-row">
              <Hand
                groups={result.groups[seat]}
                loose={result.loose[seat]}
                card={(id) => face(id)}
              />
              {laid.length > 0 && (
                <fieldset class="rm-group rm-group--laid" aria-label={text.laid}>
                  <span class="rm-cards">{laid.map((id) => face(id, true))}</span>
                  <small aria-hidden="true">+</small>
                </fieldset>
              )}
            </div>
            <p class="rm-counted__line">
              <span>{fill(text.looseCards, { n: total(result.loose[seat]) })}</span>
              <span>{fill(text.points, { n: scores[seat] })}</span>
            </p>
            {laid.length > 0 && <p class="rm-counted__note">+ {text.laid}</p>}
          </section>
        );
      })}
      {view.phase === "summary" && (
        <div class="rm-actions">
          {view.turn === you ? (
            <button
              type="button"
              class="duo-button duo-button--primary rm-button"
              data-testid="rm-next"
              disabled={!enabled}
              onClick={() => submit({ type: "next" })}
            >
              {dealText.next}
            </button>
          ) : (
            <p class="rm-status">{fill(dealText.waiting, { name: sideName(mode, them) })}</p>
          )}
        </div>
      )}
    </div>
  );
}
