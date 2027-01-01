import { sprite } from "../../themes/sprites";

/** Pip places in a 3 by 3 grid, by number. */
const SPOTS: readonly (readonly [number, number])[][] = [
  [],
  [[1, 1]],
  [
    [0, 0],
    [2, 2],
  ],
  [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
];

/** The pips of one half, turned with a tile that lies flat. */
function Pips({ n, x, y, size, flat }: Half & { size: number; flat: boolean }) {
  return (
    <g class="dom-pips">
      {SPOTS[n]?.map(([across, down]) => {
        const [i, j] = flat ? [down, across] : [across, down];
        return (
          <circle
            key={`${i}${j}`}
            cx={x + size * (0.24 + 0.26 * i)}
            cy={y + size * (0.24 + 0.26 * j)}
            r={size * 0.096}
          />
        );
      })}
    </g>
  );
}

interface Half {
  n: number;
  x: number;
  y: number;
}

/** A tile's body and pips between two half squares of side `size`, drawn with a 1 px inset. */
export function TileFace({ a, b, size }: { a: Half; b: Half; size: number }) {
  const flat = a.y === b.y;
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y),
    width = flat ? size * 2 : size,
    height = flat ? size : size * 2;
  const round = size * 0.18;
  return (
    <>
      <rect class="dom-edge" x={x + 1} y={y + 1} width={width - 2} height={height - 2} rx={round} />
      <rect
        class="dom-face"
        x={x + 1}
        y={y + 1}
        width={width - 2}
        height={height - 2 - size * 0.08}
        rx={round}
      />
      <path
        class="dom-bar"
        d={
          flat
            ? `M${x + size} ${y + size * 0.16}V${y + size * 0.78}`
            : `M${x + size * 0.18} ${y + size}H${x + size * 0.82}`
        }
      />
      <Pips {...a} size={size} flat={flat} />
      <Pips {...b} size={size} flat={flat} />
    </>
  );
}

/** An upright tile on its own, for a hand. */
export function Tile({ top, bottom }: { top: number; bottom: number }) {
  return (
    <svg class="dom-upright" viewBox="0 0 44 88" preserveAspectRatio="none" aria-hidden="true">
      <TileFace a={{ n: top, x: 0, y: 0 }} b={{ n: bottom, x: 0, y: 44 }} size={44} />
    </svg>
  );
}

/** A face-down tile: the theme's picture, or one drawn here. */
export function Back() {
  const art = sprite("122-dominoes", "back");
  return art ? (
    <img class="dom-back" src={art} alt="" />
  ) : (
    <svg class="dom-back" viewBox="25 0 50 100" aria-hidden="true">
      <rect class="dom-back__body" x="27" y="2" width="46" height="96" rx="9" />
      <rect class="dom-back__line" x="34" y="10" width="32" height="80" rx="5" />
      <path class="dom-back__mark" d="M50 36l10 14-10 14-10-14z" />
    </svg>
  );
}
