import type { NimState } from "@web-games/two-player-core/games/55-bubble-nim";
import { sprite } from "../../themes/sprites";
import { bubbleCentre, COLUMNS, type NimLayout, ROWS } from "./geometry";
import { text } from "./messages";

/** Muted tints, one per row; shape and shading carry the meaning, not the colour. */
const ROW_TINTS = ["#e9806f", "#e6bf62", "#6fcf9a", "#4bbab0", "#6aa0e6", "#a98be3"] as const;

export interface SheetProps {
  state: Pick<NimState, "pressed" | "last">;
  layout: NimLayout;
  /** The run the finger has lit, or null. */
  pending: { row: number; from: number; to: number } | null;
  animate: boolean;
  testId: string;
}

function Dome({ tint, r }: { tint: string; r: number }) {
  const href = sprite("55-bubble-nim", ROW_TINTS.slice(0, 3).some((c) => c === tint) ? "p1" : "p2");
  if (href)
    return <image href={href} x={-r * 1.17} y={-r * 1.17} width={r * 2.34} height={r * 2.34} />;
  return (
    <>
      <circle class="bn-shade" cy={r * 0.1} r={r} />
      <circle fill={tint} r={r} />
      <circle class="bn-glaze" cx={r * 0.06} cy={r * 0.1} r={r * 0.84} />
      <ellipse
        class="bn-glint"
        cx={-r * 0.3}
        cy={-r * 0.36}
        rx={r * 0.36}
        ry={r * 0.2}
        transform={`rotate(-35 ${-r * 0.3} ${-r * 0.36})`}
      />
    </>
  );
}

function Dimple({ tint, r }: { tint: string; r: number }) {
  return (
    <>
      <circle class="bn-dish" r={r * 0.86} />
      <circle class="bn-dish-ring" r={r * 0.86} stroke={tint} />
      <circle class="bn-dish-core" r={r * 0.42} />
    </>
  );
}

/** The sheet of bubbles of one seat: a tray, domes that are up, dimples that are pressed, the lit run. */
export function Sheet({ state, layout, pending, animate, testId }: SheetProps) {
  const { cell } = layout;
  const r = cell * 0.4;
  const { last } = state;
  const rows = Array.from({ length: ROWS }, (_, row) => row);
  const columns = Array.from({ length: COLUMNS }, (_, column) => column);
  return (
    <svg
      class="bn-sheet"
      data-testid={testId}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={text.sheet}
    >
      <rect
        class="bn-tray"
        x={layout.left - 8}
        y={layout.sheetTop - 8}
        width={COLUMNS * cell + 16}
        height={ROWS * cell + 16}
        rx={16}
      />
      {rows.map((row) =>
        columns.map((column) => {
          const c = bubbleCentre(layout, row, column);
          const down = state.pressed[row * COLUMNS + column] === true;
          const tint = ROW_TINTS[row] ?? "#a9abcb";
          const lit =
            pending !== null &&
            pending.row === row &&
            column >= pending.from &&
            column <= pending.to;
          const popped =
            animate &&
            last !== null &&
            last.row === row &&
            column >= last.from &&
            column <= last.to;
          return (
            <g
              key={`${row}-${column}`}
              transform={`translate(${c.x} ${c.y})`}
              data-testid={`${testId}-b-${row}-${column}`}
              data-pressed={down ? "true" : "false"}
              data-lit={lit ? "true" : "false"}
            >
              <g
                class={`bn-bubble${lit ? " bn-lit" : ""}${popped && down ? " bn-pop" : ""}`}
                style={popped && down ? { "--i": column - (last?.from ?? 0) } : undefined}
              >
                {down ? <Dimple tint={tint} r={r} /> : <Dome tint={tint} r={r} />}
                {lit && <circle class="bn-halo" r={r * 1.14} />}
                {popped && down && <circle class="bn-flash" r={r * 0.9} />}
              </g>
            </g>
          );
        }),
      )}
    </svg>
  );
}
