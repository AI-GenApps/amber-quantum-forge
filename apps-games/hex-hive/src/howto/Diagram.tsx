import { scaledHexPoints } from "../board/geometry";
import { TileFace } from "../board/Tile";
import { PALETTE } from "../theme/palette";

const KEYS = ["E", "D", "S", "A", "Q", "W"];
const ANGLES = [-30, 30, 90, 150, 210, 270];

/** The six directions around a hexagon with the key for each. */
export function DirectionDiagram() {
  return (
    <svg
      class="hh-diagram"
      viewBox="-4 -4 8 8"
      role="img"
      aria-label="Six slide directions: Q north-west, W north, E north-east, A south-west, S south, D south-east"
    >
      <polygon
        points={scaledHexPoints(1.1)}
        fill={PALETTE.combRaised}
        stroke={PALETTE.border}
        stroke-width="0.08"
      />
      {ANGLES.map((angle, index) => {
        const rad = (angle * Math.PI) / 180;
        return (
          <g key={KEYS[index]}>
            <line
              x1={Math.cos(rad) * 1.2}
              y1={Math.sin(rad) * 1.2}
              x2={Math.cos(rad) * 2.0}
              y2={Math.sin(rad) * 2.0}
              stroke={PALETTE.amber}
              stroke-width="0.14"
              stroke-linecap="round"
            />
            <circle cx={Math.cos(rad) * 3} cy={Math.sin(rad) * 3} r="0.75" fill={PALETTE.amber} />
            <text
              x={Math.cos(rad) * 3}
              y={Math.sin(rad) * 3 + 0.05}
              text-anchor="middle"
              dominant-baseline="central"
              font-size="0.95"
              font-weight="800"
              fill={PALETTE.brown}
              font-family="var(--wg-font-display)"
            >
              {KEYS[index]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Two equal tiles meeting and becoming the next tier. */
export function MergeDiagram({ tier = 1 }: { tier?: number }) {
  return (
    <div
      class="hh-merge"
      role="img"
      aria-label={`Two tier ${tier} tiles merge into one tier ${tier + 1} tile`}
    >
      <span class="hh-merge-tile">
        <TileFace tier={tier} palette="honey" />
      </span>
      <span class="hh-merge-plus" aria-hidden="true">
        +
      </span>
      <span class="hh-merge-tile">
        <TileFace tier={tier} palette="honey" />
      </span>
      <span class="hh-merge-plus" aria-hidden="true">
        =
      </span>
      <span class="hh-merge-tile">
        <TileFace tier={tier + 1} palette="honey" />
      </span>
    </div>
  );
}
