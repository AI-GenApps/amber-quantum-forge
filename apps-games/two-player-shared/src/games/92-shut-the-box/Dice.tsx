import { fill } from "../../i18n";
import { text } from "./messages";

/** Pip positions on a 3 by 3 face, as [column, row] pairs. */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

export interface DieProps {
  /** 1 to 6, or null for a blank die before the first roll. */
  value: number | null;
  size: number;
  tumbling: boolean;
  testId: string;
}

/** One die: a white rounded tile with ink pips, drawn in code. */
export function Die({ value, size, tumbling, testId }: DieProps) {
  const pips = value === null ? [] : (PIPS[value] ?? []);
  return (
    <svg
      class={`sb-die${tumbling ? " sb-die--tumble" : ""}`}
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role="img"
      aria-label={value === null ? text.die : fill(text.dieShowing, { value })}
      data-testid={testId}
      data-value={value ?? ""}
    >
      <rect x="3" y="3" width="42" height="42" rx="11" class="sb-die__body" />
      <rect x="3" y="3" width="42" height="42" rx="11" class="sb-die__rim" />
      {value === null ? (
        <text x="24" y="33" class="sb-die__blank">
          ?
        </text>
      ) : null}
      {pips.map(([column, row]) => (
        <circle key={`${column}${row}`} cx={12 + column * 12} cy={12 + row * 12} r="4" />
      ))}
    </svg>
  );
}
