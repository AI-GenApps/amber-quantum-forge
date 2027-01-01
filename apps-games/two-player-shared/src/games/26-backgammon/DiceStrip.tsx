import type { Seat } from "@web-games/two-player-core";
import type { BackgammonAction } from "@web-games/two-player-core/games/26-backgammon";
import { fill } from "../../i18n";
import { DieFace } from "../../kits/card";
import type { BgLayout } from "./geometry";
import { text } from "./messages";
import type { DiceShown } from "./moves";

export interface DiceStripProps {
  layout: BgLayout;
  seat: Seat;
  dice: DiceShown | null;
  /** The ROLL button is live: this seat is to roll, in play, and no bot plays it. */
  canRoll: boolean;
  /** Tapping the dice swaps which die a shared landing uses. */
  canSwap: boolean;
  say: string;
  onSwap(): void;
  submit(action: BackgammonAction): boolean;
}

const DIE = 38;

/** The seat's strip under the board: its two dice, the ROLL button and what to do now. */
export function DiceStrip({
  layout,
  seat,
  dice,
  canRoll,
  canSwap,
  say,
  onSwap,
  submit,
}: DiceStripProps) {
  const values = dice?.values ?? [0, 0];
  return (
    <div
      class="bg-strip"
      data-testid={`bg-strip-${seat}`}
      style={{
        left: `${layout.boardLeft}px`,
        top: `${layout.stripTop}px`,
        width: `${layout.boardW}px`,
        height: `${layout.stripH}px`,
      }}
    >
      <div class="bg-dice" data-testid={`bg-dice-${seat}`} data-left={dice?.left ?? 0}>
        {values.map((value, i) => (
          <button
            key={i}
            type="button"
            class={`bg-die${dice?.spent[i] ? " bg-die--spent" : ""}`}
            data-testid={`bg-die-${seat}-${i}`}
            data-value={value}
            data-spent={dice?.spent[i] ? "true" : "false"}
            disabled={!canSwap}
            aria-label={fill(canSwap ? text.swapDie : text.die, { n: value })}
            onClick={onSwap}
          >
            <DieFace value={value} size={DIE} />
          </button>
        ))}
        {dice && dice.left > 1 ? <span class="bg-dice__times">x{dice.left}</span> : null}
      </div>
      <button
        type="button"
        class="duo-button duo-button--primary bg-roll"
        data-testid={`bg-roll-${seat}`}
        disabled={!canRoll}
        onClick={() => {
          submit({ type: "roll" });
        }}
      >
        {text.roll}
      </button>
      <p class="bg-say duo-hud duo-hud--inline" data-testid={`bg-say-${seat}`} aria-live="polite">
        {say}
      </p>
    </div>
  );
}
