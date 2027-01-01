import { fill } from "../../i18n";
import { DieFace } from "../../kits/card";
import { text } from "./messages";
import type { PressHandlers } from "./useFinger";

const dieLabel = (shown: boolean, held: boolean) => {
  if (held) return shown ? text.dieShowingHeld : text.dieHeld;
  return shown ? text.dieShowing : text.die;
};

export interface DiceRowProps {
  seat: string;
  dice: readonly number[];
  held: readonly boolean[];
  /** Taps toggle held: it is this seat's turn, the dice are rolled and a roll is left. */
  canHold: boolean;
  /** Steps of the roll animation left; the dice that are not held show passing faces. */
  tumble: number;
  size: number;
  press(act: () => void): PressHandlers;
  onHold(die: number): void;
}

/** A face that is not the real one, for the animation: it moves with the step and the die. */
const passing = (value: number, die: number, tumble: number): number =>
  ((value + die + tumble * 2) % 6) + 1;

/** The five dice of the turn. A held die is lifted and ringed. */
export function DiceRow({ seat, dice, held, canHold, tumble, size, press, onHold }: DiceRowProps) {
  return (
    <ul class="ds-dice" data-testid={`ds-dice-${seat}`}>
      {dice.map((value, die) => {
        const isHeld = held[die] === true;
        const shown = tumble > 0 && !isHeld ? passing(value, die, tumble) : value;
        return (
          <li key={die}>
            <button
              type="button"
              class={`ds-die${isHeld ? " ds-die--held" : ""}${tumble > 0 && !isHeld ? " ds-die--tumble" : ""}`}
              style={{ width: `${size}px`, height: `${size}px` }}
              disabled={!canHold}
              aria-pressed={isHeld}
              aria-label={fill(dieLabel(value > 0, isHeld), { n: die + 1, value })}
              data-testid={`ds-die-${seat}-${die}`}
              data-value={value}
              {...press(() => onHold(die))}
            >
              <DieFace value={shown} held={isHeld} size={size} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
