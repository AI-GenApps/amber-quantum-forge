import type { Seat } from "@web-games/two-player-core";
import { PITS } from "@web-games/two-player-core/games/58-mancala";
import { fill } from "../../i18n";
import { boardViewer } from "../../shell/seats";
import { type MancalaLayout, pitCentre, storeCentre } from "./layout";
import { text } from "./messages";
import { Stones } from "./Stones";
import type { Frame } from "./sowing";

export interface MancalaBoardProps {
  online?: boolean;
  layout: MancalaLayout;
  /** The seat whose copy this is: its row is nearest, its store on the right. */
  seat: Seat;
  frame: Frame;
  /** Pits of this seat that may be tapped now (drawn with a butter ring). */
  playable: readonly number[];
  testId: string;
}

const rival = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** The tray: one wooden slab, a teal dish per pit, a pill-shaped store at each end, written counts. */
export function MancalaBoard({ layout, seat, frame, playable, testId, online }: MancalaBoardProps) {
  const { trayW, trayH, pitR, pitch, rowH } = layout;
  const ox = layout.left;
  const oy = layout.top;
  const rows = [
    { owner: "rival" as const, side: rival(seat) },
    { owner: "own" as const, side: seat },
  ];
  const storeH = rowH * 2 - 6;
  return (
    <svg
      class="mancala-board"
      data-testid={testId}
      width={trayW}
      height={trayH}
      viewBox={`0 0 ${trayW} ${trayH}`}
      style={{ left: `${ox}px`, top: `${oy}px` }}
      role="img"
      aria-label={online ? text.trayYou : fill(text.tray, { name: boardViewer(seat) })}
    >
      <rect class="mancala-tray" x="1" y="1" width={trayW - 2} height={trayH - 2} rx="26" />
      <rect class="mancala-grain" x="9" y="9" width={trayW - 18} height={trayH - 18} rx="20" />
      <g transform={`translate(${-ox} ${-oy})`}>
        {(["rival", "own"] as const).map((owner) => {
          const side = owner === "own" ? seat : rival(seat);
          const c = storeCentre(layout, owner);
          const n = frame.stores[side];
          return (
            <g
              key={owner}
              class={`mancala-store mancala-store--${side}`}
              data-testid={`${testId}-store-${owner}`}
              data-stones={n}
              data-side={side}
            >
              <rect
                x={c.x - (pitch - 6) / 2}
                y={c.y - storeH / 2}
                width={pitch - 6}
                height={storeH}
                rx={(pitch - 6) / 2}
              />
              <Stones count={Math.min(n, 12)} cx={c.x} cy={c.y} radius={pitch * 0.7} />
              <circle
                class="mancala-store__badge"
                cx={c.x}
                cy={c.y}
                r={Math.min(16, pitch * 0.4)}
              />
              <text class="mancala-store__count" x={c.x} y={c.y} dy="0.35em">
                {n}
              </text>
            </g>
          );
        })}
        {rows.map(({ owner, side }) =>
          Array.from({ length: PITS }, (_, pit) => {
            const c = pitCentre(layout, owner, pit);
            const n = frame.pits[side][pit] ?? 0;
            const hot = frame.hot?.seat === side && frame.hot.pit === pit;
            const landed = frame.ring !== null && frame.hot !== null && landedOn(frame, side, pit);
            const open = owner === "own" && playable.includes(pit);
            const labelY = owner === "own" ? c.y + pitR + 12 : c.y - pitR - 4;
            return (
              <g
                key={`${owner}-${pit}`}
                class={`mancala-pit${hot ? " mancala-pit--hot" : ""}${landed ? " mancala-pit--land" : ""}${open ? " mancala-pit--open" : ""}`}
                data-testid={`${testId}-pit-${owner}-${pit}`}
                data-stones={n}
              >
                <circle class="mancala-pit__dish" cx={c.x} cy={c.y} r={pitR} />
                <Stones count={n} cx={c.x} cy={c.y} radius={pitR} />
                <text class="mancala-pit__count" x={c.x} y={labelY} text-anchor="middle">
                  {n}
                </text>
              </g>
            );
          }),
        )}
      </g>
    </svg>
  );
}

/** True when the stone of this frame has just dropped into `pit` of `side`. */
const landedOn = (frame: Frame, side: Seat, pit: number): boolean => {
  const mover = frame.hot?.seat;
  const ring = frame.ring;
  if (mover === undefined || ring === null) return false;
  if (ring === PITS) return false;
  if (ring < PITS) return side === mover && pit === ring;
  return side !== mover && pit === ring - PITS - 1;
};
