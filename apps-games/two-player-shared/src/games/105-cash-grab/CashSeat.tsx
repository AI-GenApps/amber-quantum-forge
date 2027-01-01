import {
  type CashAction,
  type CashView,
  HEIGHT,
  STEPS_PER_SECOND,
  WIDTH,
} from "@web-games/two-player-core/games/105-cash-grab";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { boardViewer, opponentName } from "../../shell/seats";
import { CASH, SEAT_COLOUR } from "./colours";
import { frameFor, MOUTH_CENTRE, toPixel, viewBoxOf } from "./frame";
import { LootLayer } from "./LootLayer";
import { text } from "./messages";
import { makeCashSink } from "./sink";
import { Safe, TableFloor } from "./Table";
import "./cashGrab.css";

/** How long, in steps, the safe slot stays lit after a bank. */
const FLASH_TICKS = 24;
/** Seconds shown before a hint is dropped. */
const HINT_TICKS = 6 * STEPS_PER_SECOND;

interface Gains {
  /** Counts banks seen, so an effect can fire once per bank. */
  readonly count: number;
  readonly at: number;
  readonly gain: number;
}

/** Watches this seat's bank in its view: a rise is a bank, a fall is a new round. */
const useGains = (view: CashView): Gains => {
  const memo = useRef({ bank: view.banks[view.you], count: 0, at: -FLASH_TICKS, gain: 0 });
  const bank = view.banks[view.you];
  const seen = memo.current;
  if (bank > seen.bank) {
    seen.count += 1;
    seen.at = view.tick;
    seen.gain = bank - seen.bank;
  }
  seen.bank = bank;
  return { count: seen.count, at: seen.at, gain: seen.gain };
};

/** One seat of Cash Grab: its half of the table, the loot, its safe and a small clock, drawn upright. */
export function CashSeat({
  seat,
  view,
  phase,
  mode,
  isBot,
  submit,
  size,
  feel,
  reducedMotion,
  online: room,
}: SeatProps<CashView, CashAction>) {
  const { width, height } = size;
  const online = room === true;
  const frame = useMemo(() => frameFor({ width, height }, online), [width, height, online]);
  const live = useRef(new Set<number>());
  const sink = useMemo(
    () =>
      isBot
        ? null
        : makeCashSink(
            frame,
            submit,
            live.current,
            (point) => feel.emit("tap", { seat, x: point.x, y: point.y }),
            online,
          ),
    [isBot, frame, submit, feel, seat, online],
  );
  useSeatSink(sink);

  const gains = useGains(view);
  useEffect(() => {
    if (gains.count === 0) return;
    const at = toPixel(frame, MOUTH_CENTRE);
    feel.emit("score", { seat, x: at.x, y: at.y });
  }, [gains.count, frame, feel, seat]);
  const flash = gains.count > 0 && view.tick >= gains.at && view.tick - gains.at < FLASH_TICKS;

  const rival = seat === "p1" ? "p2" : "p1";
  const own = view.banks[seat];
  const other = view.banks[rival];
  const seconds = Math.ceil(view.ticksLeft / STEPS_PER_SECOND);
  const playing = phase === "playing";
  const hint = isBot ? seatText.bot : playing && view.tick < HINT_TICKS ? text.hint : "";
  const status = view.over ? (own === other ? "tie" : own > other ? "ahead" : "behind") : "open";

  return (
    <div
      class={`cash cash--${seat}`}
      data-testid={`cash-${seat}`}
      data-phase={phase}
      data-reduced={reducedMotion ? "true" : "false"}
      data-status={status}
    >
      <svg
        class="cash__table"
        style={online ? { background: CASH.rim } : undefined}
        viewBox={viewBoxOf(frame)}
        preserveAspectRatio="none"
        role="img"
        aria-label={fill(text.table, { viewer: boardViewer(seat, online) })}
      >
        <TableFloor own={SEAT_COLOUR[seat]} />
        {online && (
          <g transform={`rotate(180 ${WIDTH / 2} ${HEIGHT / 2})`}>
            <Safe colour={SEAT_COLOUR[rival]} bank={null} flash={false} />
          </g>
        )}
        <Safe colour={SEAT_COLOUR[seat]} bank={online ? null : own} flash={flash} />
        <LootLayer
          seat={seat}
          loot={view.loot}
          fingers={view.fingers}
          reducedMotion={reducedMotion}
        />
      </svg>
      <GameScore label={text.banked} value={own} data-testid={`cash-own-${seat}`} />
      <GameScore
        label={opponentName(mode, seat)}
        value={other}
        corner="right"
        data-testid={`cash-rival-${seat}`}
      />
      <p
        class="duo-hud duo-hud--prompt duo-hud--side cash__clock"
        style={
          online
            ? { top: "4px", left: "4px", width: "44px" }
            : { "--duo-side": `${Math.floor((width - WIDTH * frame.scale) / 2)}px` }
        }
        data-testid={`cash-clock-${seat}`}
        data-ticks={view.ticksLeft}
      >
        {seconds}
      </p>
      {flash ? (
        <p key={gains.count} class="cash__gain" data-testid={`cash-gain-${seat}`}>
          +{gains.gain}
        </p>
      ) : null}
      {hint ? (
        <GameHint
          class="cash__hint"
          style={
            online
              ? {
                  top: "8px",
                  bottom: "auto",
                  left: "calc(50% + 20px)",
                  maxWidth: "calc(100% - 60px)",
                }
              : undefined
          }
          data-testid={`hint-${seat}`}
        >
          {hint}
        </GameHint>
      ) : null}
    </div>
  );
}
