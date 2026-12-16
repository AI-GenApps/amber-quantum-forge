import type { DishKind } from "@web-games/two-player-core/games/42-sushi-snatch";
import { DISH_DRAW } from "./layout";

/** One dish drawn around the origin, about 50 points across. Slices turn with the ring. */
export function DishGlyph({ kind, turn }: { kind: DishKind; turn: number }) {
  if (kind === "slice") {
    return (
      <g class="sushi-slice" transform={`rotate(${turn})`}>
        <rect class="sushi-slice__rice" x="-21" y="-8" width="42" height="18" rx="9" />
        <rect class="sushi-slice__fish" x="-23" y="-13" width="46" height="17" rx="8.5" />
        <rect class="sushi-slice__stripe" x="-15" y="-9" width="30" height="4" rx="2" />
      </g>
    );
  }
  if (kind === "rice") {
    return (
      <g class="sushi-rice">
        <path class="sushi-rice__body" d="M0 -24 L23 15 Q0 24 -23 15 Z" />
        <path class="sushi-rice__band" d="M-15 4 L15 4 L20 14 Q0 20 -20 14 Z" />
        <circle class="sushi-rice__dot" cx="0" cy="-6" r="2.4" />
      </g>
    );
  }
  return (
    <g class="sushi-pot">
      <path class="sushi-pot__steam" d="M-8 -13 q-5 -6 0 -11 M6 -13 q5 -6 0 -11" />
      <path
        class="sushi-pot__body"
        d="M-20 -7 H20 V8 a13 13 0 0 1 -13 13 H-7 a13 13 0 0 1 -13 -13 Z"
      />
      <rect class="sushi-pot__lid" x="-22" y="-11" width="44" height="7" rx="3.5" />
      <path class="sushi-pot__chilli" d="M-6 2 q6 -6 12 0 q-3 8 -12 0 Z" />
    </g>
  );
}

export const DISH_NAMES: Readonly<Record<DishKind, string>> = {
  slice: "Fish slice, 1 point",
  rice: "Rice ball, 3 points",
  decoy: "Chilli pot, minus 1 point",
};

export { DISH_DRAW };

/** The turntable: tray, painted ring, spokes that turn with the ring and the teal centre disc. */
export function Tray({
  cx,
  cy,
  radius,
  turn,
}: {
  cx: number;
  cy: number;
  radius: number;
  turn: number;
}) {
  const spokes = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <g data-testid="sushi-tray">
      <circle class="sushi-tray" cx={cx} cy={cy} r={radius + 8} />
      <circle class="sushi-ring" cx={cx} cy={cy} r={radius} />
      <circle class="sushi-ring__inner" cx={cx} cy={cy} r={radius * 0.6} />
      <g transform={`rotate(${turn} ${cx} ${cy})`}>
        {spokes.map((deg) => (
          <line
            key={deg}
            class="sushi-spoke"
            x1={cx + radius * 0.62 * Math.cos((deg * Math.PI) / 180)}
            y1={cy + radius * 0.62 * Math.sin((deg * Math.PI) / 180)}
            x2={cx + radius * 0.97 * Math.cos((deg * Math.PI) / 180)}
            y2={cy + radius * 0.97 * Math.sin((deg * Math.PI) / 180)}
          />
        ))}
      </g>
      <circle class="sushi-hub" cx={cx} cy={cy} r={radius * 0.34} />
    </g>
  );
}
