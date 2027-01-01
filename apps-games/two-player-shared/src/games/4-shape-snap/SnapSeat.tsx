import {
  CARDS_TO_WIN,
  correctIndex,
  REVEAL_TICKS,
  type SnapAction,
  type SnapView,
  TRAY_SIZE,
} from "@web-games/two-player-core/games/4-shape-snap";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { TurnPrompt } from "../../layout";
import { sideName } from "../../shell/seats";
import { ShapeGlyph } from "./ShapeGlyph";
import "./snap.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

const ITEM_MIN = 84;
const ITEM_MAX = 104;
const CARD_MIN = 76;
const CARD_MAX = 120;
/** Height used by the status row and the three gaps between rows. */
const CHROME = 22 + 24 + 12;

export interface SnapSizes {
  item: number;
  card: number;
}

/** Item tiles are at least 84 px; the card takes the height that is left. */
const snapSizes = (width: number, height: number): SnapSizes => {
  const item = Math.round(
    Math.max(ITEM_MIN, Math.min(ITEM_MAX, (width - 40) / 3, (height - CHROME - CARD_MIN - 8) / 2)),
  );
  const card = Math.round(Math.max(CARD_MIN, Math.min(CARD_MAX, height - CHROME - 8 - item * 2)));
  return { item, card };
};

const TRAY_ROWS: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4],
];

const pips = (won: number) =>
  Array.from({ length: CARDS_TO_WIN }, (_, i) => (
    <span key={i} class="snap-pip" data-on={i < won ? "true" : "false"} />
  ));

/** The line shown above a seat's card. */
const statusText = (
  view: SnapView,
  seat: SnapView["you"],
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  if (view.winner !== null) return sideText(mode, view.winner, text.youTake, text.takes);
  if (view.phase === "won" && view.flash) {
    if (view.flash.seat === seat) return text.got;
    return fill(text.nameGot, { name: sideName(mode, view.flash.seat) });
  }
  if (view.locks[seat] > 0) return text.lockedOut;
  if (isBot) return text.botLooking;
  if (view.dealt === 1 && view.phase !== "won") return text.match;
  return view.phase === "reveal" ? text.getSet : text.snap;
};

/** One seat of Shape Snap: the shared card and the same tray of five, upright for this player. */
export function SnapSeat({
  seat,
  view,
  phase,
  isBot,
  mode,
  submit,
  size,
  feel,
  reducedMotion,
}: SeatProps<SnapView, SnapAction>) {
  const { item, card } = snapSizes(size.width, size.height);
  const rival = seat === "p1" ? "p2" : "p1";
  const locked = view.locks[seat] > 0;
  const live = phase === "playing" && view.winner === null && view.phase !== "won";
  const open = live && !isBot && !locked;
  const fingers = useRef(new Set<number>());

  // A finger lifted anywhere frees the seat for the next tap.
  useEffect(() => {
    const lift = (event: PointerEvent): void => void fingers.current.delete(event.pointerId);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    return () => {
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
    };
  }, []);

  const choose = (index: number, row: number): void => {
    const right = view.phase === "open" && index === correctIndex(view.card, view.tray);
    if (!submit({ tap: index })) return;
    const at = { seat, x: size.width / 2, y: size.height - (item + 8) * (2 - row) };
    feel.emit(right ? "score" : "miss", at);
  };

  const fade = view.phase === "reveal" && !reducedMotion ? view.age / REVEAL_TICKS : 1;

  return (
    <div
      class={`snap-seat snap-seat--${seat}${reducedMotion ? " snap-seat--still" : ""}`}
      data-testid={`snap-seat-${seat}`}
      data-phase={view.phase}
    >
      <div class="snap-top">
        <TurnPrompt class="duo-hud--inline snap-status" data-testid={`snap-status-${seat}`}>
          {statusText(view, seat, isBot, mode)}
        </TurnPrompt>
        <div class="duo-hud duo-hud--inline snap-pips" data-testid={`snap-pips-${seat}`}>
          <span class="duo-hud__label">{text.cards}</span>
          <span class="snap-pips__group snap-pips__group--own">{pips(view.cards[seat])}</span>
          <span class="snap-pips__gap" />
          <span class="snap-pips__group snap-pips__group--rival">{pips(view.cards[rival])}</span>
        </div>
      </div>
      <div
        class="snap-card"
        style={{ height: `${card}px`, opacity: fade }}
        data-testid={`snap-card-${seat}`}
      >
        {view.card.map((entry) => (
          <ShapeGlyph
            key={`${entry.shape}-${entry.tint}`}
            item={entry}
            size={Math.round(card * 0.66)}
          />
        ))}
      </div>
      <div
        class="snap-tray"
        style={{ opacity: fade }}
        data-locked={locked ? "true" : "false"}
        data-won={view.phase === "won" ? "true" : "false"}
      >
        {TRAY_ROWS.map((indexes, row) => (
          <div key={row} class="snap-tray__row">
            {indexes.map((index) => {
              const entry = view.tray[index];
              if (!entry || index >= TRAY_SIZE) return null;
              return (
                <button
                  key={index}
                  type="button"
                  class="snap-item"
                  style={{ width: `${item}px`, height: `${item}px` }}
                  disabled={!open}
                  data-testid={`snap-item-${seat}-${index}`}
                  data-flash={view.flash?.index === index ? "true" : "false"}
                  aria-label={fill(text.item, {
                    tint: text.tints[entry.tint],
                    shape: text.shapes[entry.shape],
                  })}
                  onPointerDown={(event) => {
                    // One finger per seat: a second finger that lands while the first is down is ignored.
                    if (fingers.current.size > 0 && !fingers.current.has(event.pointerId)) return;
                    fingers.current.add(event.pointerId);
                    choose(index, row);
                  }}
                  onClick={(event) => {
                    // A real tap was already handled on press; only a keyboard "click" has no detail.
                    if (event.detail === 0) choose(index, row);
                  }}
                >
                  <ShapeGlyph item={entry} size={Math.round(item * 0.78)} />
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
