import { ALL_TILES } from "@web-games/two-player-core/games/92-shut-the-box";
import { fill } from "../../i18n";
import { text } from "./messages";

export interface RailProps {
  seat: string;
  open: readonly number[];
  selected: ReadonlySet<number>;
  /** Tiles that can still be part of a matching set; the others are dimmed after a roll. */
  playable: ReadonlySet<number> | null;
  active: boolean;
  onTile(tile: number): void;
}

/** A seat's own rail: twelve large tiles in two rows of six. A shut tile lies flat. */
export function Rail({ seat, open, selected, playable, active, onTile }: RailProps) {
  return (
    <div class="sb-rail" data-testid={`rail-${seat}`}>
      {ALL_TILES.map((tile) => {
        const shut = !open.includes(tile);
        const lifted = selected.has(tile);
        const dim = !shut && playable !== null && !playable.has(tile);
        const state = shut ? "shut" : lifted ? "lifted" : "open";
        return (
          <button
            key={tile}
            type="button"
            class={`sb-tile sb-tile--${state}${dim ? " sb-tile--dim" : ""}`}
            data-testid={`tile-${seat}-${tile}`}
            data-state={state}
            aria-label={fill(shut ? text.tileShut : lifted ? text.tilePicked : text.tileOpen, {
              tile,
            })}
            aria-pressed={lifted}
            disabled={shut || !active}
            onClick={() => onTile(tile)}
          >
            <span class="sb-tile__num">{tile}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface MiniRailProps {
  seat: string;
  name: string;
  open: readonly number[];
  total: number;
}

/** The rival's rail, small, for the score race. */
export function MiniRail({ seat, name, open, total }: MiniRailProps) {
  return (
    <div
      class="sb-mini"
      data-testid={`mini-${seat}`}
      role="img"
      aria-label={fill(text.rail, { name, total })}
    >
      <span class="sb-mini__name">{name}</span>
      <span class="sb-mini__tiles">
        {ALL_TILES.map((tile) => (
          <span
            key={tile}
            class={`sb-mini__tile${open.includes(tile) ? "" : " sb-mini__tile--shut"}`}
            data-state={open.includes(tile) ? "open" : "shut"}
          >
            {tile}
          </span>
        ))}
      </span>
      <span class="sb-mini__total" data-testid={`mini-total-${seat}`}>
        {total}
      </span>
    </div>
  );
}
