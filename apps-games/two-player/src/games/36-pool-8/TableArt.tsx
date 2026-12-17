import type { Seat } from "@web-games/two-player-core";
import { HEAD_SPOT, POCKETS, TABLE_H, TABLE_W } from "@web-games/two-player-core/games/36-pool-8";
import { RAIL } from "./field";

/** Rail sights: small lighter dots set into the wood, three on each long side. */
const SIGHTS = [47.5, 95, 142.5] as const;

/**
 * The table, drawn in table units: warm wood rail, a lighter cushion lip, mint cloth, a faint head
 * line and spot, six dark pockets with a soft inner shadow. There is no text in the picture.
 */
export function TableArt({ seat }: { seat: Seat }) {
  const pocket = `pool-pocket-${seat}`;
  const cloth = `pool-cloth-${seat}`;
  return (
    <g class="pool-table" data-testid={`pool-table-${seat}`}>
      <defs>
        <radialGradient id={pocket}>
          <stop offset="0" stop-color="#07080f" />
          <stop offset="0.72" stop-color="#14162b" />
          <stop offset="1" stop-color="#2c2f58" />
        </radialGradient>
        <radialGradient id={cloth} cx="50%" cy="46%" r="78%">
          <stop offset="0" stop-color="#7fe0b8" />
          <stop offset="1" stop-color="#43ad87" />
        </radialGradient>
      </defs>
      <rect
        class="pool-rail"
        x={-RAIL}
        y={-RAIL}
        width={TABLE_W + RAIL * 2}
        height={TABLE_H + RAIL * 2}
        rx="7"
      />
      <rect
        class="pool-rail pool-rail--inner"
        x={-RAIL + 1.2}
        y={-RAIL + 1.2}
        width={TABLE_W + RAIL * 2 - 2.4}
        height={TABLE_H + RAIL * 2 - 2.4}
        rx="6"
      />
      {SIGHTS.flatMap((y) =>
        [-RAIL / 2, TABLE_W + RAIL / 2].map((x) => (
          <circle key={`${x}-${y}`} class="pool-sight" cx={x} cy={y} r="0.8" />
        )),
      )}
      <rect class="pool-lip" x="-2" y="-2" width={TABLE_W + 4} height={TABLE_H + 4} rx="3" />
      <rect
        class="pool-cloth"
        x="0"
        y="0"
        width={TABLE_W}
        height={TABLE_H}
        fill={`url(#${cloth})`}
      />
      <line class="pool-headline" x1="0" y1={HEAD_SPOT.y} x2={TABLE_W} y2={HEAD_SPOT.y} />
      <circle class="pool-spot" cx={HEAD_SPOT.x} cy={HEAD_SPOT.y} r="0.9" />
      {POCKETS.map((p) => (
        <circle
          key={`${p.x}-${p.y}`}
          class="pool-pocket"
          cx={p.x}
          cy={p.y}
          r={p.r}
          fill={`url(#${pocket})`}
        />
      ))}
    </g>
  );
}
