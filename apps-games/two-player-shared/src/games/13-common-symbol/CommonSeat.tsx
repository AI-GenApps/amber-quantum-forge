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
  online,
}: SeatProps<SymbolView, TapAction>) {
  const rival = otherSeat(seat);
  const press = useFinger();
  const room = online === true;
  const wide = size.width > size.height;
  const available = wide ? size.width - 36 : size.height - 67;
  const limit = Math.min(CARD_MAX, wide ? size.height - 55 : size.width - 24);
  const diameter = room
    ? Math.min(limit, Math.max(available / 2, Math.min(260, available * 0.64)))
    : cardDiameter(size.width, size.height);
  const reference = Math.min(diameter, available - diameter);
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

  const card = (owner: SymbolView["you"], width: number) => {
    const own = owner === seat;
    return (
      <section
        class={own ? "cs-card" : "cs-card cs-card--reference"}
        aria-label={own ? "Your card" : "Reference card"}
        style={{ width: `${width}px`, height: `${width}px` }}
        data-testid={`cs-card-${owner}`}
        data-locked={own && locked ? "true" : "false"}
      >
        {view.cards[owner].slice(0, CARD_SYMBOLS).map((placed) => {
          const art = SCALE_RADIUS[placed.scale] * width;
          const box = room && own ? Math.max(44, art) : art;
          const centre = (width / 2) * (1 + placed.x);
          const middleY = (width / 2) * (1 + placed.y);
          const matched = view.revealed === placed.symbol;
          const name = symbolName(placed.symbol);
          const style = {
            width: `${box}px`,
            height: `${box}px`,
            left: `${centre - box / 2}px`,
            top: `${middleY - box / 2}px`,
          };
          const classes = `cs-sym${matched ? " cs-sym--match" : ""}`;
          const icon = <SymbolArt symbol={placed.symbol} size={art} rotation={placed.rotation} />;
          if (!own)
            return (
              <span
                key={placed.symbol}
                role="img"
                aria-label={name}
                data-symbol={name}
                class={classes}
                style={style}
                data-testid={`cs-sym-${owner}-${placed.symbol}`}
              >
                {icon}
              </span>
            );
          return (
            <button
              key={placed.symbol}
              type="button"
              class={classes}
              style={style}
              disabled={!live}
              data-testid={`cs-sym-${owner}-${placed.symbol}`}
              data-symbol={name}
              aria-label={name}
              {...press(() => tap(placed.symbol))}
            >
              {icon}
              {matched ? (
                <span class={`cs-plus cs-plus--${view.dealWinner ?? "none"}`}>
                  {view.dealWinner ? "+1" : ""}
                </span>
              ) : null}
            </button>
          );
        })}
      </section>
    );
  };

  const timeLeft = view.phase === "open" ? view.timeLeft / DEAL_TICKS : 0;
  return (
    <div
      class={`cs cs--${seat}${room ? " cs--room" : ""}${reducedMotion ? " cs--still" : ""}`}
      data-testid={`cs-${seat}`}
      data-phase={view.phase}
      data-locked={locked ? "true" : "false"}
    >
      <header class="cs-top" style={{ height: `${HEADER}px` }}>
        <TurnPrompt class="duo-hud--inline cs-status" data-testid={`cs-status-${seat}`}>
          {room && live
            ? wide
              ? "Tap the match on the right"
              : "Tap the match below"
            : statusText(view, seat, isBot, mode)}
        </TurnPrompt>
        {!room && (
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
        )}
      </header>
      {room ? (
        <div class={wide ? "cs-cards cs-cards--wide" : "cs-cards"}>
          {card(rival, reference)}
          {card(seat, diameter)}
        </div>
      ) : (
        card(seat, diameter)
      )}
      <div class="cs-time" aria-hidden="true">
        <span class="cs-time__fill" style={{ width: `${(timeLeft * 100).toFixed(1)}%` }} />
      </div>
    </div>
  );
}
