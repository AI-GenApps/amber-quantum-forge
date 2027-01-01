import {
  CARD_COUNT,
  type CardView,
  type FlipAction,
  type PairFlipView,
} from "@web-games/two-player-core/games/35-pair-flip";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { GameScore, TurnPrompt } from "../../layout";
import { turnText } from "../../shell/seats";
import { CardArt, cardLabel } from "./Card";
import { useMismatchHold } from "./useMismatchHold";
import "./pairflip.css";
import { text } from "./messages";

/** What a seat shows for one position: the table's card, or a mismatch still on its second. */
const shownCard = (
  view: PairFlipView,
  pos: number,
  lingering: ReadonlyMap<number, number>,
): CardView => {
  const card = view.cards[pos] as CardView;
  const symbol = lingering.get(pos);
  return card.state === "down" && symbol !== undefined ? { state: "up", symbol } : card;
};

const statusText = (
  view: PairFlipView,
  mine: boolean,
  isBot: boolean,
  seat: SeatProps["seat"],
  mode: SeatProps["mode"],
): string => {
  if (view.pairsLeft === 0) return text.cleared;
  if (mine) return view.first === null ? text.yourTurnFlip : text.second;
  if (isBot) return text.botThinking;
  return turnText(mode, seat, view.turn);
};

/** One seat of Pair Flip: the whole table, upright, with this seat's pair count. */
export function PairFlipSeat({
  seat,
  view,
  phase,
  isBot,
  mode,
  submit,
  feel,
  size,
  online,
  reducedMotion,
}: SeatProps<PairFlipView, FlipAction>) {
  const { lingering, blocked } = useMismatchHold(view);
  const mine = view.turn === seat;
  const active = mine && !isBot && phase === "playing" && !blocked && view.pairsLeft > 0;
  // Only one finger flips cards: a tap by a second pointer while another is down is dropped.
  const extra = useRef(false);

  // Sparks and sounds for what just happened, reported once by the first seat.
  const seen = useRef({
    attempts: view.attempts,
    first: view.first,
    pairs: view.pairs.p1 + view.pairs.p2,
  });
  useEffect(() => {
    if (seat !== "p1") return;
    const was = seen.current;
    const pairs = view.pairs.p1 + view.pairs.p2;
    seen.current = { attempts: view.attempts, first: view.first, pairs };
    if (pairs > was.pairs) feel.emit("score", { seat, x: 160, y: 160 });
    else if (view.attempts > was.attempts) feel.emit("miss");
    else if (view.first !== null && was.first === null) feel.emit("tap", { seat, x: 160, y: 160 });
  }, [seat, feel, view.attempts, view.first, view.pairs.p1, view.pairs.p2, view.pairs]);

  return (
    <div
      data-online={online === true || undefined}
      style={online === true ? { maxHeight: Math.min(size.width * 1.3, 560) } : undefined}
      class={`pf pf--${seat}${mine ? "" : " pf--waiting"}${reducedMotion ? " pf--still" : ""}`}
      data-testid={`pf-${seat}`}
      data-turn={mine ? "yours" : "rival"}
      data-attempts={view.attempts}
    >
      <div class="pf__top">
        <TurnPrompt class="duo-hud--inline" data-testid={`pf-status-${seat}`}>
          {online === true && mine && view.first === null && view.pairsLeft > 0
            ? text.flip
            : statusText(view, mine, isBot, seat, mode)}
        </TurnPrompt>
        <GameScore
          class="duo-hud--inline pf__pairs"
          label={text.pairs}
          value={view.pairs[seat]}
          data-testid={`pf-pairs-${seat}`}
        />
      </div>
      <div
        class="pf__grid"
        onPointerDown={(event) => {
          extra.current = !event.isPrimary;
        }}
      >
        {Array.from({ length: CARD_COUNT }, (_, pos) => {
          const card = shownCard(view, pos, lingering);
          const open = card.state === "down" && active;
          return (
            <button
              key={pos}
              type="button"
              class={`pf__card pf__card--${card.state}`}
              data-testid={`card-${seat}-${pos}`}
              data-state={card.state}
              data-symbol={card.state === "down" ? undefined : card.symbol}
              disabled={!open}
              aria-label={cardLabel(card, pos)}
              onClick={() => {
                if (extra.current) {
                  extra.current = false;
                  return;
                }
                submit({ flip: pos });
              }}
            >
              <CardArt card={card} selected={view.first === pos} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
