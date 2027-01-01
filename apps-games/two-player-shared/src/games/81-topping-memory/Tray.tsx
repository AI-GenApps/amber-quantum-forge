import { TOPPING_COUNT } from "@web-games/two-player-core/games/81-topping-memory";
import { fill } from "../../i18n";
import { text } from "./messages";
import { ToppingGlyph } from "./Toppings";

export interface TrayProps {
  seat: string;
  tile: number;
  shake: boolean;
  disabled: boolean;
  onPick(topping: number): void;
}

/** The seat's own tray: six white tiles on a slate bar. Taps before the build phase shake the tray. */
export function Tray({ seat, tile, shake, disabled, onPick }: TrayProps) {
  return (
    <div class={`tm-tray${shake ? " tm-tray--shake" : ""}`} data-testid={`tm-tray-${seat}`}>
      {Array.from({ length: TOPPING_COUNT }, (_, topping) => (
        <button
          key={topping}
          type="button"
          class="tm-tile"
          style={{ width: `${tile}px`, height: `${tile}px` }}
          data-testid={`tm-tile-${seat}-${topping}`}
          aria-label={fill(text.add, { topping: text.toppings[topping] ?? "" })}
          disabled={disabled}
          onClick={() => onPick(topping)}
        >
          <ToppingGlyph topping={topping} size={Math.round(tile * 0.72)} />
        </button>
      ))}
    </div>
  );
}
