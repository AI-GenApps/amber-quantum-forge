import type { DiceAction, DiceView } from "@web-games/two-player-core/games/10-dice-sheet";
import { otherSeat } from "@web-games/two-player-core/match";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { DiceRow } from "./DiceRow";
import { SheetBlock } from "./SheetBlock";
import type { SheetSpec } from "./spec";
import { useFinger } from "./useFinger";
import "./diceSheet.css";

/** Steps and length of the roll animation: 8 steps of 75 ms, 0.6 s. */
const TUMBLE_STEPS = 8;
const TUMBLE_MS = 75;
const DIE_MAX = 48;
const ROLLS = 3;

export interface SeatLayout {
  die: number;
  row: number;
}

/** Row and die sizes for a seat region: the sheet gets what the dice and the button leave. */
export const seatLayout = (width: number, height: number, rows: number): SeatLayout => {
  const die = Math.max(40, Math.min(DIE_MAX, Math.floor((width - 16 - 4 * 8) / 5)));
  const spare = height - 24 - 18 - (die + 8) - 52 - 24;
  return { die, row: Math.max(26, Math.min(36, Math.floor(spare / rows))) };
};

/** The line above the sheet. */
export const statusText = (view: DiceView, seat: DiceView["you"], isBot: boolean): string => {
  if (view.turn === null) return "Sheets full";
  if (view.turn !== seat) return isBot ? "Your turn" : "Their turn";
  if (isBot) return "Bot is playing";
  if (!view.rolled) return "Your turn: roll";
  return view.rollsLeft > 0 ? "Hold, roll or write" : "Write a row";
};

/** The label on the big button under the dice. */
export const buttonText = (
  view: DiceView,
  picked: number | null,
  seat: DiceView["you"],
): string => {
  if (view.turn !== seat) return "Waiting";
  if (picked !== null) return `Score ${view.preview[picked] ?? 0}`;
  if (view.rollsLeft <= 0) return "Pick a row";
  return `Roll ${ROLLS - view.rollsLeft + 1}`;
};

/** Builds the seat view of a dice-sheet game from its sheet spec: games 10 and 89 differ only in data. */
export function createDiceSheetSeat(spec: SheetSpec) {
  const rowCount = Math.max(
    spec.blocks[0].length + (spec.config.bonus ? 1 : 0),
    spec.blocks[1].length,
  );
  return function DiceSheetSeat({
    seat,
    view,
    phase,
    isBot,
    submit,
    size,
    feel,
    reducedMotion,
  }: SeatProps<DiceView, DiceAction>) {
    const rival = otherSeat(seat);
    const press = useFinger();
    const { die, row } = seatLayout(size.width, size.height, rowCount);
    const live = phase === "playing" && view.turn === seat && !isBot;
    const [tumble, setTumble] = useState(0);
    const [chosen, setChosen] = useState<number | null>(null);
    const picked =
      live && chosen !== null && view.rolled && view.sheets[seat][chosen] === null ? chosen : null;
    const settled = tumble === 0;

    // The dice tumble for 0.6 s after every roll, in both copies of the table.
    const rollKey = view.rolled ? `${view.turnNo}:${view.rollsLeft}` : "";
    // biome-ignore lint/correctness/useExhaustiveDependencies: the roll key is the trigger
    useEffect(() => {
      if (rollKey === "") {
        setTumble(0);
        return undefined;
      }
      if (view.turn === seat && isBot) {
        feel.emit("tap", { seat, x: size.width / 2, y: size.height / 2 });
      }
      if (reducedMotion) return undefined;
      setTumble(TUMBLE_STEPS);
      const timer = setInterval(() => setTumble((left) => Math.max(0, left - 1)), TUMBLE_MS);
      const stop = setTimeout(() => clearInterval(timer), (TUMBLE_STEPS + 1) * TUMBLE_MS);
      return () => {
        clearInterval(timer);
        clearTimeout(stop);
      };
    }, [rollKey]);

    // A new turn clears the chosen row; the seat that just wrote a row hears and feels it.
    const filled = view.sheets[seat].filter((value) => value !== null).length;
    const lastFilled = useRef(filled);
    const lastTotal = useRef(view.totals[seat]);
    // biome-ignore lint/correctness/useExhaustiveDependencies: a new turn is the trigger
    useEffect(() => {
      setChosen(null);
      const wrote = filled > lastFilled.current;
      const gained = view.totals[seat] - lastTotal.current;
      lastFilled.current = filled;
      lastTotal.current = view.totals[seat];
      if (wrote) feel.emit(gained > 0 ? "score" : "miss", { seat, x: size.width / 2, y: row * 3 });
    }, [view.turnNo]);

    const roll = (): void => {
      if (!live || !settled || view.rollsLeft <= 0) return;
      if (submit({ type: "roll" }))
        feel.emit("tap", { seat, x: size.width / 2, y: size.height - 30 });
    };
    const write = (): void => {
      if (picked !== null) submit({ type: "score", row: picked });
    };
    const hold = (index: number): void => {
      if (!live || !settled || !view.rolled || view.rollsLeft <= 0) return;
      if (submit({ type: "hold", die: index })) {
        feel.emit("tap", { seat, x: size.width / 2, y: size.height - 80 });
      }
    };
    const choose = (index: number): void => {
      if (!live || !view.rolled) return;
      setChosen((current) => (current === index ? null : index));
    };

    const canPick = live && view.rolled;
    const canHold = live && settled && view.rolled && view.rollsLeft > 0;
    const action = picked !== null ? write : roll;
    const actionOn = live && (picked !== null || (settled && view.rollsLeft > 0));
    const used = ROLLS - view.rollsLeft;
    return (
      <div
        class={`ds ds--${seat} ds--${spec.theme}${view.turn === seat ? "" : " ds--wait"}${reducedMotion ? " ds--still" : ""}`}
        data-testid={`ds-${seat}`}
        data-turn={view.turn === seat ? "yours" : "theirs"}
        data-rolls-left={view.rollsLeft}
      >
        <header class="ds-top">
          <p class="ds-status" data-testid={`ds-status-${seat}`}>
            {statusText(view, seat, isBot)}
          </p>
          <p class="ds-totals" data-testid={`ds-totals-${seat}`}>
            <span class="ds-totals__own" data-testid={`ds-total-${seat}`}>
              {view.totals[seat]}
            </span>
            <span class="ds-totals__rival" data-testid={`ds-total-${rival}-in-${seat}`}>
              {view.totals[rival]}
            </span>
          </p>
        </header>
        <div class="ds-sheet">
          {spec.blocks.map((rows, index) => (
            <SheetBlock
              key={rows[0]}
              spec={spec}
              rows={rows}
              seat={seat}
              rival={rival}
              view={view}
              canPick={canPick}
              selected={picked}
              rowHeight={row}
              press={press}
              onPick={choose}
              withBonus={index === 0 && spec.config.bonus !== null}
            />
          ))}
        </div>
        <DiceRow
          seat={seat}
          dice={view.dice}
          held={view.held}
          canHold={canHold}
          tumble={tumble}
          size={die}
          press={press}
          onHold={hold}
        />
        <button
          type="button"
          class={`ds-roll${picked !== null ? " ds-roll--score" : ""}`}
          disabled={!actionOn}
          data-testid={`ds-roll-${seat}`}
          data-mode={picked !== null ? "score" : "roll"}
          {...press(action)}
        >
          <span class="ds-roll__label">{buttonText(view, picked, seat)}</span>
          <span class="ds-roll__pips" aria-hidden="true">
            {Array.from({ length: ROLLS }, (_, i) => (
              <span key={i} class="ds-pip" data-on={i < used ? "true" : "false"} />
            ))}
          </span>
        </button>
      </div>
    );
  };
}
