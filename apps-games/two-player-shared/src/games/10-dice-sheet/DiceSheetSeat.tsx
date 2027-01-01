import type { DiceAction, DiceView } from "@web-games/two-player-core/games/10-dice-sheet";
import { otherSeat } from "@web-games/two-player-core/match";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { TurnPrompt } from "../../layout";
import { turnText } from "../../shell/seats";
import { DiceRow } from "./DiceRow";
import { SheetBlock } from "./SheetBlock";
import type { SheetSpec } from "./spec";
import { useFinger } from "./useFinger";
import "./diceSheet.css";
import { fill } from "../../i18n";
import { text } from "./messages";

/** Steps and length of the roll animation: 8 steps of 75 ms, 0.6 s. */
const TUMBLE_STEPS = 8;
const TUMBLE_MS = 75;
const DIE_MAX = 48;
const ROLLS = 3;
const SHORT_HEIGHT = 340;

export interface SeatLayout {
  die: number;
  row: number;
  short: boolean;
}

/** Row and die sizes for a seat region: the sheet gets what the dice and the button leave. */
const seatLayout = (width: number, height: number, rows: number): SeatLayout => {
  // A short half puts the dice and the button side by side.
  if (height < SHORT_HEIGHT) {
    const spare = height - 30 - 22 - 46 - 16;
    return { die: 34, row: Math.max(23, Math.min(36, Math.floor(spare / rows))), short: true };
  }
  const die = Math.max(40, Math.min(DIE_MAX, Math.floor((width - 16 - 4 * 8) / 5)));
  const spare = height - 30 - 18 - (die + 8) - 52 - 24;
  return { die, row: Math.max(26, Math.min(36, Math.floor(spare / rows))), short: false };
};

/** The line above the sheet. */
const statusText = (
  view: DiceView,
  seat: DiceView["you"],
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  if (view.turn === null) return text.sheetsFull;
  if (view.turn !== seat) return turnText(mode, seat, view.turn);
  if (isBot) return text.botPlaying;
  if (!view.rolled) return text.yourTurnRoll;
  return view.rollsLeft > 0 ? text.holdRollWrite : text.writeRow;
};

/** The label on the big button under the dice. */
const buttonText = (view: DiceView, picked: number | null, seat: DiceView["you"]): string => {
  if (view.turn !== seat) return text.waiting;
  if (picked !== null) return fill(text.score, { points: view.preview[picked] ?? 0 });
  if (view.rollsLeft <= 0) return text.pickRow;
  return fill(text.rollNumber, { n: ROLLS - view.rollsLeft + 1 });
};

/** Builds the seat view of a dice-sheet game from its sheet spec: games 10 and 89 differ only in data. */
export function createDiceSheetSeat(spec: SheetSpec) {
  const rowCount = Math.max(
    spec.blocks[0].length + (spec.config.bonus ? 1 : 0),
    spec.blocks[1].length,
  );
  const compactBlocks = spec.blocks.flatMap((rows, index) => {
    const split = Math.ceil((rows.length + (index === 0 && spec.config.bonus ? 1 : 0)) / 2);
    return [rows.slice(0, split), rows.slice(split)];
  });
  return function DiceSheetSeat({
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
  }: SeatProps<DiceView, DiceAction>) {
    const rival = otherSeat(seat);
    const press = useFinger();
    const compact = online === true && size.width >= 580 && size.height < 480;
    const blocks = compact ? compactBlocks : spec.blocks;
    const { die, row, short } =
      online === true
        ? {
            die: 44,
            short: compact,
            row: Math.max(
              44,
              Math.min(
                64,
                Math.floor(
                  (size.height - (compact ? 114 : 166)) /
                    (compact ? Math.ceil(rowCount / 2) : rowCount),
                ),
              ),
            ),
          }
        : seatLayout(size.width, size.height, rowCount);
    const live = phase === "playing" && view.turn === seat && !isBot;
    const [animation, setAnimation] = useState({ key: "", left: 0 });
    const [chosen, setChosen] = useState<number | null>(null);
    const picked =
      live && chosen !== null && view.rolled && view.sheets[seat][chosen] === null ? chosen : null;

    // The dice tumble for 0.6 s after every roll, in both copies of the table.
    const rollKey = view.rolled ? `${view.turnNo}:${view.rollsLeft}` : "";
    const tumble =
      !rollKey || reducedMotion ? 0 : animation.key === rollKey ? animation.left : TUMBLE_STEPS;
    const settled = tumble === 0;
    // biome-ignore lint/correctness/useExhaustiveDependencies: the roll key is the trigger
    useEffect(() => {
      if (!rollKey) return undefined;
      if (view.turn === seat && isBot) {
        feel.emit("tap", { seat, x: size.width / 2, y: size.height / 2 });
      }
      if (reducedMotion) return undefined;
      let left = TUMBLE_STEPS;
      const timer = setInterval(() => {
        left -= 1;
        setAnimation({ key: rollKey, left });
      }, TUMBLE_MS);
      const stop = setTimeout(() => {
        clearInterval(timer);
        setAnimation({ key: rollKey, left: 0 });
      }, TUMBLE_STEPS * TUMBLE_MS);
      return () => {
        clearInterval(timer);
        clearTimeout(stop);
      };
    }, [rollKey, reducedMotion]);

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
        class={`ds${online === true ? " ds--online" : ""} ds--${seat} ds--${spec.theme}${view.turn === seat ? "" : " ds--wait"}${reducedMotion ? " ds--still" : ""}${short ? " ds--short" : ""}`}
        data-testid={`ds-${seat}`}
        data-turn={view.turn === seat ? "yours" : "theirs"}
        data-rolls-left={view.rollsLeft}
      >
        <header class="ds-top">
          <TurnPrompt class="duo-hud--inline ds-status" data-testid={`ds-status-${seat}`}>
            {online === true && (!live || !view.rolled)
              ? null
              : statusText(view, seat, isBot, mode)}
          </TurnPrompt>
          {online === true ? null : (
            <p
              class="ds-totals duo-hud duo-hud--score duo-hud--inline"
              data-testid={`ds-totals-${seat}`}
            >
              <span class="duo-hud__label">{text.total}</span>
              <span class="ds-totals__own" data-testid={`ds-total-${seat}`}>
                {view.totals[seat]}
              </span>
              <span class="ds-totals__rival" data-testid={`ds-total-${rival}-in-${seat}`}>
                {view.totals[rival]}
              </span>
            </p>
          )}
        </header>
        <div class="ds-sheet">
          {blocks.map((rows, index) => (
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
              withBonus={index === (compact ? 1 : 0) && spec.config.bonus !== null}
            />
          ))}
        </div>
        <div class="ds-foot">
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
            <span class="ds-roll__label">
              {online === true && view.turn !== seat ? text.roll : buttonText(view, picked, seat)}
            </span>
            <span class="ds-roll__pips" aria-hidden="true">
              {Array.from({ length: ROLLS }, (_, i) => (
                <span key={i} class="ds-pip" data-on={i < used ? "true" : "false"} />
              ))}
            </span>
          </button>
        </div>
      </div>
    );
  };
}
