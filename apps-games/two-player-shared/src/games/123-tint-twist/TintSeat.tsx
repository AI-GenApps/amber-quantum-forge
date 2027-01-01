import { otherSeat, type Seat } from "@web-games/two-player-core";
import {
  face,
  isAny,
  lays,
  type TintAction,
  type TintView,
} from "@web-games/two-player-core/games/123-tint-twist";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { dealText } from "../../kits/messages/deal";
import { seatText } from "../../shell/messages/seats";
import { sideName, sideText } from "../../shell/seats";
import { Back, Face, Mark, TINTS } from "./Card";
import { ColorPicker } from "./ColorPicker";
import { text } from "./messages";
import "./tint.css";

type Props = SeatProps<TintView, TintAction>;

function cardName(card: number) {
  const { kind, color, value } = face(card);
  if (color === null) return kind === "any" ? text.any : text.any3;
  const what =
    kind === "number"
      ? value
      : kind === "skip"
        ? text.skip
        : kind === "return"
          ? text.back
          : text.add2;
  return fill(text.card, { color: text.colors[color] as string, what });
}

/** One deal's end: both hands face up and what they were worth. */
function Summary({ view, mode, submit, enabled }: Props & { enabled: boolean }) {
  const { result, you } = view;
  const row = (seat: Seat, hand: readonly number[]) => (
    <div class="tt-shown" data-seat={seat}>
      <p>
        <span>{sideName(mode, seat)}</span>
        <small>{dealText.left}</small>
        <strong data-testid={`tt-left-${seat}`}>{result?.left[seat]}</strong>
      </p>
      <div class="tt-shown__cards">
        {[...hand]
          .sort((a, b) => a - b)
          .map((card) => (
            <span key={card} role="img" aria-label={cardName(card)}>
              <Face card={card} />
            </span>
          ))}
      </div>
    </div>
  );
  return (
    <div
      class={`tt-summary${view.phase === "over" ? " tt-summary--over" : ""}`}
      data-testid="tt-summary"
    >
      {row(otherSeat(you), view.rival ?? [])}
      <div class="tt-verdict" role="status">
        {view.phase === "summary" && result && (
          <>
            {result.reason === "stuck" && <small>{text.stuck}</small>}
            <strong>
              {result.winner
                ? fill(dealText.scored, { name: sideName(mode, result.winner), n: result.points })
                : dealText.equal}
            </strong>
          </>
        )}
      </div>
      {row(you, view.hand)}
      <div class="tt-actions">
        {view.phase !== "summary" ? null : view.turn === you ? (
          <button
            type="button"
            class="duo-button duo-button--primary tt-button"
            data-testid="tt-next"
            disabled={!enabled}
            onClick={() => submit({ type: "next" })}
          >
            {dealText.next}
          </button>
        ) : (
          <p class="tt-status">
            {fill(dealText.waiting, { name: sideName(mode, otherSeat(you)) })}
          </p>
        )}
      </div>
    </div>
  );
}

export function TintSeat(props: Props) {
  const { view, mode, phase, isBot, submit, feel, online } = props;
  const { you, color, drawn, last } = view;
  const them = otherSeat(you);
  const mine = view.turn === you;
  const enabled = mine && phase === "playing" && !isBot;
  const playing = view.phase === "play";
  const top = view.played.at(-1) as number;
  const moves = playing && mine ? lays(view.hand, top, color, drawn) : [];
  const playable = new Set(moves.map((move) => move.card));
  const canDraw = drawn === null && (view.pile > 0 || view.played.length > 1);
  const [picked, pick] = useState<number | null>(null);
  const [note, say] = useState("");
  // The card just drawn starts selected, unless it still needs a colour.
  const chosen = picked ?? (drawn !== null && !isAny(drawn) ? drawn : null);
  const selected = enabled && chosen !== null && playable.has(chosen) ? chosen : null;

  // A drawn card that does not fit ends the turn at once: it stays marked until the hand changes.
  const held = useRef(view.hand);
  const [fresh, mark] = useState<number | null>(null);
  useEffect(() => {
    const added = view.hand.filter((card) => !held.current.includes(card));
    if (!added.length && view.hand.length === held.current.length) return;
    held.current = view.hand;
    mark(last?.kind === "draw" && last.seat === you ? (added[0] ?? null) : null);
  }, [view.hand, last, you]);
  // One phone passed between friends never carries the mark over.
  const marked = online || mode === "bot" ? fresh : null;

  const key = `${view.deal}/${view.played.length}/${view.pile}/${view.turn}/${view.phase}/${last?.kind}${last?.seat}`;
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    // A choice lasts until something happens on the table.
    pick(null);
    say("");
    if (!playing) feel.emit("score");
    else if (last) feel.emit(last.kind === "lay" ? "hit" : "tap");
  }, [key, playing, last, feel]);

  const play = (card: number, chosenColor?: number) => {
    submit(
      chosenColor === undefined ? { type: "lay", card } : { type: "lay", card, color: chosenColor },
    );
    pick(null);
  };
  const choose = (card: number) => {
    if (!enabled) return;
    if (!playable.has(card)) {
      feel.emit("miss");
      pick(null);
      const name = text.colors[color] as string;
      return say(
        drawn !== null
          ? text.onlyDrawn
          : face(card).kind === "any3"
            ? fill(text.needs, { name })
            : fill(text.noFit, { name }),
      );
    }
    say("");
    if (card === selected) {
      if (!isAny(card)) return play(card);
      return pick(null);
    }
    feel.emit("tap");
    pick(card);
  };

  const name = sideName(mode, them);
  const status = () => {
    if (!playing) return "";
    if (note) return note;
    if (selected !== null && isAny(selected)) return text.choose;
    if (drawn !== null) return text.drewFits;
    if (mine && !moves.length) return canDraw ? text.mustDraw : text.mustPass;
    if (last?.added) {
      const taker = otherSeat(last.seat);
      const took =
        last.added === 1
          ? sideText(mode, taker, text.youTookOne, text.tookOne)
          : fill(sideText(mode, taker, text.youTook, text.took), { n: last.added });
      return mine && last.seat === you ? `${took} ${text.again}` : took;
    }
    if (mine && last?.seat === you && last.kind === "lay") return text.again;
    if (last?.seat === them && last.kind !== "lay")
      return fill(last.kind === "draw" ? text.drew : text.passed, { name });
    return mine ? seatText.yourTurn : fill(seatText.turnOf, { name });
  };

  const tint = TINTS[color as 0];
  const backs = Math.min(view.sizes[them], 9);
  return (
    <div
      class={`tt${online ? " tt--online" : ""}`}
      data-testid={`tt-${you}`}
      data-turn={view.turn}
      data-enabled={enabled}
    >
      <div class="tt-rival" data-testid="tt-rival" data-seat={them}>
        <div
          class="tt-backs"
          role="img"
          aria-label={fill(view.sizes[them] === 1 ? text.rivalOne : text.rival, {
            name,
            n: view.sizes[them],
          })}
        >
          {playing && Array.from({ length: backs }, (_, i) => <Back key={i} />)}
          {playing && <strong>{view.sizes[them]}</strong>}
        </div>
        {playing && view.sizes[them] === 1 && <span class="tt-last">{text.last}</span>}
        <span class="tt-deal">{fill(dealText.deal, { n: view.deal })}</span>
      </div>
      {playing ? (
        <>
          <div class="tt-table" style={{ "--tint": tint.fill }}>
            <div class="tt-cards">
              <div class="tt-pile" role="img" aria-label={fill(text.pile, { n: view.pile })}>
                <Back />
                <strong>{view.pile}</strong>
              </div>
              <div
                key={top}
                class="tt-top"
                role="img"
                data-testid="tt-top"
                aria-label={`${fill(text.top, { card: cardName(top) })} ${fill(text.color, { name: text.colors[color] as string })}.`}
              >
                <Face card={top} />
              </div>
            </div>
            <p
              class="tt-tag"
              data-testid="tt-tag"
              data-color={color}
              style={{ background: tint.fill, color: tint.ink }}
            >
              <Mark color={color} />
              {text.colors[color]}
            </p>
          </div>
          <p class="tt-status" aria-live="polite">
            {status()}
          </p>
          <div class="tt-actions">
            {selected !== null && isAny(selected) ? (
              <ColorPicker onPick={(c) => play(selected, c)} />
            ) : enabled ? (
              <>
                <button
                  type="button"
                  class={`duo-button tt-button${moves.length && drawn === null ? "" : " tt-button--only"}`}
                  data-testid={canDraw ? "tt-draw" : "tt-pass"}
                  onClick={() => submit({ type: canDraw ? "draw" : "pass" })}
                >
                  {canDraw ? text.draw : text.pass}
                </button>
                {selected !== null && (
                  <button
                    type="button"
                    class="duo-button duo-button--primary tt-button"
                    data-testid="tt-play"
                    onClick={() => play(selected)}
                  >
                    {text.play}
                  </button>
                )}
              </>
            ) : null}
          </div>
          <fieldset
            class={`tt-hand${view.hand.length > 21 ? " tt-hand--many" : ""}`}
            aria-label={text.hand}
          >
            {view.hand.length === 1 && <span class="tt-last">{text.last}</span>}
            {view.hand.length > 21 && <span class="tt-count">{view.hand.length}</span>}
            {[...view.hand]
              .sort((a, b) => a - b)
              .map((card) => (
                <button
                  key={card}
                  type="button"
                  class="tt-card"
                  data-testid={`tt-card-${card}`}
                  aria-label={cardName(card)}
                  aria-pressed={card === selected}
                  aria-disabled={!playable.has(card)}
                  data-dim={enabled && !playable.has(card)}
                  data-drawn={card === drawn || card === marked}
                  onClick={() => choose(card)}
                >
                  <Face card={card} />
                </button>
              ))}
          </fieldset>
        </>
      ) : (
        <Summary {...props} enabled={phase === "playing" && !isBot} />
      )}
    </div>
  );
}
