import type { Seat } from "@web-games/two-player-core";
import {
  GRID,
  type Ship,
  type Shot,
  shipCells,
  sunkShips,
} from "@web-games/two-player-core/games/96-fleet-hunt";
import { text } from "./messages";
import { burstPath, ShipArt } from "./ShipArt";

type SeaKind = "target" | "own";

export interface SeaProps {
  kind: SeaKind;
  /** The seat looking at it, for the colour of its own ships. */
  seat: Seat;
  cell: number;
  /** Own fleet, for `own`. */
  fleet?: readonly Ship[] | null;
  /** Shots on this grid with their answers: yours for `target`, the rival's for `own`. */
  shots: readonly Shot[];
  /** Rival ships you have sunk, for `target`. */
  sunk?: readonly Ship[];
  /** Cell aimed at, for `target`. */
  aim?: number | null;
  /** The newest shot, so its mark can pop. */
  newest?: number | null;
  animate: boolean;
  testId: string;
}

/** One wavy path for the whole sea: a short wave on every other cell. */
const waves = (cell: number): string => {
  const parts: string[] = [];
  const w = cell * 0.2;
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      if ((x + y) % 2 === 1) continue;
      const cx = (x + 0.5) * cell - w;
      const cy = (y + 0.55) * cell;
      parts.push(`M${cx} ${cy} q${w / 2} ${-cell * 0.12} ${w} 0 t${w} 0`);
    }
  }
  return parts.join(" ");
};

const Mark = ({
  result,
  x,
  y,
  cell,
  fresh,
  testId,
}: {
  result: Shot["result"];
  x: number;
  y: number;
  cell: number;
  fresh: boolean;
  testId: string;
}) => {
  const cx = (x + 0.5) * cell;
  const cy = (y + 0.5) * cell;
  return (
    <g
      class={`fh-mark fh-mark--${result}${fresh ? " fh-mark--new" : ""}`}
      data-testid={testId}
      data-result={result}
    >
      {result === "miss" ? (
        <circle class="fh-mark__ring" cx={cx} cy={cy} r={cell * 0.2} />
      ) : (
        <path class="fh-mark__burst" d={burstPath(cx, cy, cell * 0.4)} />
      )}
    </g>
  );
};

/** One 8 by 8 sea: the shots fired at it, and either your own fleet or the rival ships you sank. */
export function Sea({
  kind,
  seat,
  cell,
  fleet,
  shots,
  sunk,
  aim,
  newest,
  animate,
  testId,
}: SeaProps) {
  const size = cell * GRID;
  const fired = new Set(shots.map((s) => s.cell));
  const lost = kind === "own" && fleet ? sunkShips(fleet, fired) : [];
  const lostKeys = new Set(lost.flatMap(shipCells));
  const hulls: { ship: Ship; owner: Seat; state: "afloat" | "sunk" }[] =
    kind === "own"
      ? (fleet ?? []).map((ship) => ({
          ship,
          owner: seat,
          state: shipCells(ship).every((c) => lostKeys.has(c))
            ? ("sunk" as const)
            : ("afloat" as const),
        }))
      : (sunk ?? []).map((ship) => ({
          ship,
          owner: seat === "p1" ? "p2" : "p1",
          state: "sunk" as const,
        }));
  return (
    <svg
      class={`fh-sea fh-sea--${kind}`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={kind === "target" ? text.enemy : text.mine}
      data-testid={testId}
    >
      <rect class="fh-sea__water" width={size} height={size} rx={Math.max(4, cell * 0.2)} />
      <path class="fh-sea__waves" d={waves(cell)} />
      {Array.from({ length: GRID + 1 }, (_, i) => (
        <g key={i} class="fh-sea__lines">
          <path d={`M${i * cell} 0 V${size}`} />
          <path d={`M0 ${i * cell} H${size}`} />
        </g>
      ))}
      {hulls.map(({ ship, owner, state }) => (
        <ShipArt
          key={`${ship.row}-${ship.col}-${ship.length}`}
          ship={ship}
          left={0}
          top={0}
          cell={cell}
          owner={owner}
          state={state}
          testId={`${testId}-ship-${ship.row}-${ship.col}`}
        />
      ))}
      {shots.map((shot) => (
        <Mark
          key={shot.cell}
          result={shot.result}
          x={shot.cell % GRID}
          y={Math.floor(shot.cell / GRID)}
          cell={cell}
          fresh={animate && newest === shot.cell}
          testId={`${testId}-shot-${shot.cell}`}
        />
      ))}
      {aim !== null && aim !== undefined ? (
        <g
          class="fh-aim"
          data-testid={`${testId}-aim`}
          data-cell={aim}
          transform={`translate(${(aim % GRID) * cell} ${Math.floor(aim / GRID) * cell})`}
        >
          <rect
            class="fh-aim__box"
            x={2}
            y={2}
            width={cell - 4}
            height={cell - 4}
            rx={cell * 0.18}
          />
          <path
            class="fh-aim__hair"
            d={`M${cell / 2} 2 V${cell * 0.32} M${cell / 2} ${cell * 0.68} V${cell - 2} M2 ${cell / 2} H${cell * 0.32} M${cell * 0.68} ${cell / 2} H${cell - 2}`}
          />
          <circle class="fh-aim__dot" cx={cell / 2} cy={cell / 2} r={Math.max(1.5, cell * 0.05)} />
        </g>
      ) : null}
    </svg>
  );
}
