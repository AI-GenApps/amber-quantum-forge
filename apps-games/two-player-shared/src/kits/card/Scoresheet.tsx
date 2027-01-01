import type { Scoresheet as Sheet } from "@web-games/two-player-core/kits/card";
import { isFilled } from "@web-games/two-player-core/kits/card";
import type { PerSeat, Seat } from "@web-games/two-player-core/match";
import "./card.css";
import { cardText } from "../messages/card";

export interface ScoreRow<K extends string> {
  readonly key: K;
  readonly label: string;
}

export interface ScoresheetProps<K extends string> {
  /** The seat whose view this is: its column comes first and is the one that can be filled. */
  seat: Seat;
  rows: readonly ScoreRow<K>[];
  sheets: PerSeat<Sheet<K>>;
  totals: PerSeat<number>;
  /** What the current dice would score in a row; shown on the open rows the seat can fill. */
  preview?(row: K): number;
  /** True while it is this seat's turn and it may pick a row. */
  canPick: boolean;
  onPick?(row: K): void;
  /** Column headings. Default "You" and "Rival". */
  names?: PerSeat<string>;
}

const rival = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** A two-column scoresheet. Open rows show a preview button for the seat to move; filled rows show the score. */
export function Scoresheet<K extends string>({
  seat,
  rows,
  sheets,
  totals,
  preview,
  canPick,
  onPick,
  names,
}: ScoresheetProps<K>) {
  const other = rival(seat);
  const label = (s: Seat): string => names?.[s] ?? (s === seat ? cardText.you : cardText.rival);
  return (
    <table class="scoresheet" data-testid={`scoresheet-${seat}`}>
      <thead>
        <tr>
          <th scope="col">
            <span class="sr-only">{cardText.row}</span>
          </th>
          <th scope="col" class={`scoresheet__head scoresheet__head--${seat}`}>
            {label(seat)}
          </th>
          <th scope="col" class={`scoresheet__head scoresheet__head--${other}`}>
            {label(other)}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const mine = sheets[seat];
          const filled = isFilled(mine, row.key);
          return (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td class="scoresheet__cell" data-testid={`sheet-${seat}-${row.key}`}>
                {filled ? (
                  <span class="scoresheet__value">{mine.entries[row.key]}</span>
                ) : canPick && preview ? (
                  <button
                    type="button"
                    class="scoresheet__pick"
                    data-testid={`pick-${seat}-${row.key}`}
                    onClick={() => onPick?.(row.key)}
                  >
                    {preview(row.key)}
                  </button>
                ) : (
                  <span class="scoresheet__empty">
                    <span class="sr-only">{cardText.empty}</span>
                    <span aria-hidden="true">-</span>
                  </span>
                )}
              </td>
              <td class="scoresheet__cell" data-testid={`sheet-${other}-${row.key}`}>
                {isFilled(sheets[other], row.key) ? sheets[other].entries[row.key] : "-"}
              </td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{cardText.total}</th>
          <td data-testid={`total-${seat}`}>{totals[seat]}</td>
          <td data-testid={`total-${other}`}>{totals[other]}</td>
        </tr>
      </tfoot>
    </table>
  );
}
