import {
  CARD_SYMBOLS,
  DEAL_TICKS,
  POINTS_TO_WIN,
  SCALE_RADIUS,
  type SymbolView,
  type TapAction,
} from "@web-games/two-player-core/games/13-common-symbol";
import { otherSeat } from "@web-games/two-player-core/match";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { TurnPrompt } from "../../layout";
import { sideName, sideSays } from "../../shell/seats";
import { SymbolArt, symbolName } from "./symbols";
import { useFinger } from "./useFinger";
import "./commonSymbol.css";

const HEADER = 34;
const CARD_MIN = 200;
const CARD_MAX = 360;

/** Diameter of a seat's round card: as wide as the seat allows, under the header line. */
const cardDiameter = (width: number, height: number): number =>
  Math.round(Math.max(CARD_MIN, Math.min(CARD_MAX, width - 24, height - HEADER - 10)));

/** The line above a seat's card. */
const statusText = (
  view: SymbolView,
  seat: SymbolView["you"],
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  const rival = otherSeat(seat);
  if (view.scores[seat] >= POINTS_TO_WIN) return sideSays(mode, seat, "win", "wins");
  if (view.scores[rival] >= POINTS_TO_WIN) return sideSays(mode, rival, "win", "wins");
  if (view.phase === "result") {
    if (view.dealWinner !== null) {
      const who = sideName(mode, view.dealWinner);
      return `${who} found it${who === "You" ? "!" : ""}`;
    }
    return "Nobody found it";
  }
  if (view.locked[seat] > 0) return "Locked out";
  return isBot ? "Bot is looking" : "Find the match";
};

/** One seat of Common Symbol: its own round card of eight symbols, upright for the player. */
export function CommonSeat({
  seat,
  view,
  phase,
  isBot,
  submit,
  size,
  feel,
  reducedMotion,
  mode,
}: SeatProps<SymbolView, TapAction>) {
  const rival = otherSeat(seat);
  const press = useFinger();
  const diameter = cardDiameter(size.width, size.height);
  const locked = view.locked[seat] > 0;
  const live = phase === "playing" && view.phase === "open" && !isBot && !locked;
  const middle = { seat, x: size.width / 2, y: size.height / 2 };

  // Sound and feel for what happened on this seat's card.
  const wrong = useRef(view.wrongTaps[seat]);
  const dealt = useRef(`${view.dealIndex}:${view.phase}`);
  const dealKey = `${view.dealIndex}:${view.phase}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the counters and the deal key are the triggers
  useEffect(() => {
    if (view.wrongTaps[seat] > wrong.current) feel.emit("miss", middle);
    wrong.current = view.wrongTaps[seat];
    if (dealKey !== dealt.current) {
      dealt.current = dealKey;
      if (view.phase === "result" && view.dealWinner === seat) feel.emit("score", middle);
    }
  }, [view.wrongTaps[seat], dealKey]);

  const tap = (symbol: number): void => {
    if (!live) return;
    if (submit({ type: "tap", symbol })) feel.emit("tap", middle);
  };

  const timeLeft = view.phase === "open" ? view.timeLeft / DEAL_TICKS : 0;
  return (
    <div
      class={`cs cs--${seat}${reducedMotion ? " cs--still" : ""}`}
      data-testid={`cs-${seat}`}
      data-phase={view.phase}
      data-locked={locked ? "true" : "false"}
    >
      <header class="cs-top" style={{ height: `${HEADER}px` }}>
        <TurnPrompt class="duo-hud--inline cs-status" data-testid={`cs-status-${seat}`}>
          {statusText(view, seat, isBot, mode)}
        </TurnPrompt>
        <p class="cs-score duo-hud duo-hud--score duo-hud--inline">
          <span class="duo-hud__label">Points</span>
          <span class="cs-score__own" data-testid={`cs-score-${seat}`}>
            {view.scores[seat]}
          </span>
          <span class="cs-score__rival" data-testid={`cs-rival-${seat}`}>
            {view.scores[rival]}
          </span>
          <span class="cs-score__goal">/{POINTS_TO_WIN}</span>
        </p>
      </header>
      <div
        class="cs-card"
        style={{ width: `${diameter}px`, height: `${diameter}px` }}
        data-testid={`cs-card-${seat}`}
        data-locked={locked ? "true" : "false"}
      >
        {view.cards[seat].slice(0, CARD_SYMBOLS).map((placed) => {
          const box = SCALE_RADIUS[placed.scale] * diameter;
          const centre = (diameter / 2) * (1 + placed.x);
          const middleY = (diameter / 2) * (1 + placed.y);
          const matched = view.revealed === placed.symbol;
          const name = symbolName(placed.symbol);
          return (
            <button
              key={placed.symbol}
              type="button"
              class={`cs-sym${matched ? " cs-sym--match" : ""}`}
              style={{
                width: `${box}px`,
                height: `${box}px`,
                left: `${centre - box / 2}px`,
                top: `${middleY - box / 2}px`,
              }}
              disabled={!live}
              data-testid={`cs-sym-${seat}-${placed.symbol}`}
              data-symbol={name}
              aria-label={name}
              {...press(() => tap(placed.symbol))}
            >
              <SymbolArt symbol={placed.symbol} size={box} rotation={placed.rotation} />
              {matched ? (
                <span class={`cs-plus cs-plus--${view.dealWinner ?? "none"}`}>
                  {view.dealWinner ? "+1" : ""}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div class="cs-time" aria-hidden="true">
        <span class="cs-time__fill" style={{ width: `${(timeLeft * 100).toFixed(1)}%` }} />
      </div>
    </div>
  );
}
