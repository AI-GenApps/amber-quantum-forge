import type { DiceView } from "@web-games/two-player-core/games/10-dice-sheet";
import type { Seat } from "@web-games/two-player-core/match";
import { fill } from "../../i18n";
import { text } from "./messages";
import { RowIcon } from "./RowIcon";
import type { SheetSpec } from "./spec";
import type { PressHandlers } from "./useFinger";

export interface SheetBlockProps {
  spec: SheetSpec;
  rows: readonly number[];
  seat: Seat;
  rival: Seat;
  view: DiceView;
  /** Rows may be picked: it is this seat's turn, the dice are rolled and the dice have settled. */
  canPick: boolean;
  selected: number | null;
  rowHeight: number;
  press(act: () => void): PressHandlers;
  onPick(row: number): void;
  /** Draws the bonus counter under the rows (the first block of a sheet with a bonus). */
  withBonus: boolean;
}

const cell = (value: number | null, preview: number | null) => {
  if (value !== null) return <span class="ds-num">{value}</span>;
  if (preview !== null) return <span class="ds-num ds-num--preview">{preview}</span>;
  return <span class="ds-num ds-num--empty" />;
};

/** One block of the sheet: a head with the two column markers, then one button row per scoring row. */
export function SheetBlock({
  spec,
  rows,
  seat,
  rival,
  view,
  canPick,
  selected,
  rowHeight,
  press,
  onPick,
  withBonus,
}: SheetBlockProps) {
  const { bonus } = spec.config;
  const earned = (who: Seat): boolean => bonus !== null && view.upper[who] >= bonus.threshold;
  return (
    <div class="ds-block" data-testid={`ds-block-${seat}`}>
      <div class="ds-head" aria-hidden="true">
        <span class="ds-head__dot ds-head__dot--own" />
        <span class="ds-head__dot ds-head__dot--rival" />
      </div>
      {rows.map((row) => {
        const def = spec.config.rows[row];
        const style = spec.rows[row];
        if (!def || !style) return null;
        const key = def.key as keyof typeof text.rows;
        const name = text.rows[key];
        const shortName = text.short[key];
        const own = view.sheets[seat][row] ?? null;
        const open = own === null;
        const preview = canPick && open ? (view.preview[row] ?? null) : null;
        const pickable = canPick && open;
        return (
          <button
            key={def.key}
            type="button"
            class="ds-row"
            style={{ height: `${rowHeight}px` }}
            disabled={!pickable}
            data-testid={`ds-row-${seat}-${row}`}
            data-state={!open ? "filled" : row === selected ? "selected" : "open"}
            aria-pressed={row === selected}
            aria-label={open ? name : fill(text.rowScored, { row: name, points: own as number })}
            {...press(() => onPick(row))}
          >
            <RowIcon glyphs={style.glyphs} />
            <span class="ds-row__name">{shortName}</span>
            <span class="ds-col ds-col--own" data-testid={`ds-own-${seat}-${row}`}>
              {cell(own, preview)}
            </span>
            <span class="ds-col ds-col--rival" data-testid={`ds-rival-${seat}-${row}`}>
              {cell(view.sheets[rival][row] ?? null, null)}
            </span>
          </button>
        );
      })}
      {withBonus && bonus ? (
        <div class="ds-bonus" style={{ height: `${rowHeight}px` }} data-testid={`ds-bonus-${seat}`}>
          <span class="ds-bonus__ring">{bonus.threshold}</span>
          <span class="ds-row__name">{fill(text.bonus, { points: bonus.points })}</span>
          <span class="ds-col ds-col--own" data-earned={earned(seat) ? "true" : "false"}>
            {earned(seat) ? `+${bonus.points}` : `${view.upper[seat]}/${bonus.threshold}`}
          </span>
          <span class="ds-col ds-col--rival" data-earned={earned(rival) ? "true" : "false"}>
            {earned(rival) ? `+${bonus.points}` : `${view.upper[rival]}/${bonus.threshold}`}
          </span>
        </div>
      ) : null}
    </div>
  );
}
