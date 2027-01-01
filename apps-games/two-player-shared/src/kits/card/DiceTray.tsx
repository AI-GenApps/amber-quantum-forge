import type { DiceHand } from "@web-games/two-player-core/kits/card";
import { hasRolled } from "@web-games/two-player-core/kits/card";
import { DieFace } from "./DieFace";
import "./card.css";
import { fill } from "../../i18n";
import { cardText } from "../messages/card";

export interface DiceTrayProps {
  hand: DiceHand;
  /** Taps toggle a hold; only offered after the first roll while a roll is left. */
  canHold: boolean;
  canRoll: boolean;
  onToggle?(index: number): void;
  onRoll?(): void;
  /** Die size in pixels. Default 52. */
  dieSize?: number;
}

/** The dice of one turn with hold toggles and the roll button. */
export function DiceTray({
  hand,
  canHold,
  canRoll,
  onToggle,
  onRoll,
  dieSize = 52,
}: DiceTrayProps) {
  const holdable = canHold && hasRolled(hand) && hand.rollsLeft > 0;
  return (
    <div class="dice-tray" data-testid="dice-tray">
      <ul class="dice-tray__dice">
        {hand.values.map((value, index) => (
          <li key={index}>
            <button
              type="button"
              class="dice-tray__die"
              data-testid={`die-slot-${index}`}
              disabled={!holdable}
              aria-pressed={hand.held[index] === true}
              aria-label={fill(hand.held[index] ? cardText.dieHeld : cardText.die, {
                n: index + 1,
              })}
              onClick={() => onToggle?.(index)}
            >
              <DieFace value={value} held={hand.held[index] === true} size={dieSize} />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        class="duo-button duo-button--primary dice-tray__roll"
        data-testid="roll"
        disabled={!canRoll || hand.rollsLeft <= 0}
        onClick={() => onRoll?.()}
      >
        {fill(hasRolled(hand) ? cardText.rollAgain : cardText.roll, { left: hand.rollsLeft })}
      </button>
    </div>
  );
}
