import {
  type CashAction,
  type CashView,
  STEPS_PER_SECOND,
} from "@web-games/two-player-core/games/105-cash-grab";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { SEAT_COLOUR } from "./colours";
import { frameFor, MOUTH_CENTRE, toPixel, viewBoxOf } from "./frame";
import { LootLayer } from "./LootLayer";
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
  isBot,
  submit,
  size,
  feel,
  reducedMotion,
}: SeatProps<CashView, CashAction>) {
  const { width, height } = size;
  const frame = useMemo(() => frameFor({ width, height }), [width, height]);
  const live = useRef(new Set<number>());
  const sink = useMemo(
    () =>
      isBot
        ? null
        : makeCashSink(frame, submit, live.current, (point) =>
            feel.emit("tap", { seat, x: point.x, y: point.y }),
          ),
    [isBot, frame, submit, feel, seat],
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
  const hint = isBot
    ? "Bot"
    : playing && view.tick < HINT_TICKS
      ? "Drag coins to your safe. Notes need two fingers."
      : "";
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
        viewBox={viewBoxOf(frame)}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Cash Grab table as seen by ${seat === "p1" ? "Red" : "Blue"}`}
      >
        <TableFloor own={SEAT_COLOUR[seat]} />
        <Safe colour={SEAT_COLOUR[seat]} bank={own} flash={flash} />
        <LootLayer
          seat={seat}
          loot={view.loot}
          fingers={view.fingers}
          reducedMotion={reducedMotion}
        />
      </svg>
      <div class="cash__hud" aria-hidden="false">
        <span class="cash__chip cash__chip--rival" style={{ borderColor: SEAT_COLOUR[rival] }}>
          <span class="cash__chip-label">Rival</span>
          <strong data-testid={`cash-rival-${seat}`}>{other}</strong>
        </span>
        <span class="cash__clock" data-testid={`cash-clock-${seat}`} data-ticks={view.ticksLeft}>
          {seconds}
        </span>
        <span class="cash__chip" style={{ borderColor: SEAT_COLOUR[seat] }}>
          <span class="cash__chip-label">You</span>
          <strong data-testid={`cash-own-${seat}`}>{own}</strong>
        </span>
      </div>
      {flash ? (
        <p key={gains.count} class="cash__gain" data-testid={`cash-gain-${seat}`}>
          +{gains.gain}
        </p>
      ) : null}
      {hint ? (
        <p class="cash__hint" data-testid={`hint-${seat}`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
