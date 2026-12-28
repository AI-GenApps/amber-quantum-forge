import type { Seat } from "@web-games/two-player-core";
import { TILE } from "@web-games/two-player-core/games/63-cracking-ice";
import { crackProgress, type TileState, tileCol, tileRow, tileState } from "./layout";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
const SEAT_DARK = { p1: "#B8412F", p2: "#2C6CC4" } as const;

/** A fixed zigzag of hairline segments, a little different for every tile. */
const crackPath = (index: number): string => {
  const a = ((index * 37) % 7) / 7;
  const b = ((index * 53) % 5) / 5;
  const t = TILE;
  const x0 = t * (0.2 + 0.3 * a);
  const x1 = t * (0.45 + 0.2 * b);
  const x2 = t * (0.3 + 0.4 * a);
  const x3 = t * (0.6 + 0.2 * b);
  return `M${x0.toFixed(1)} 0.6 L${x1.toFixed(1)} ${(t * 0.3).toFixed(1)} L${x2.toFixed(1)} ${(t * 0.52).toFixed(1)} L${x3.toFixed(1)} ${(t * 0.76).toFixed(1)} L${(t * 0.5).toFixed(1)} ${t - 0.6}`;
};

/** One ice tile in floor units: pale bevelled slab, crack and shake while it ages, a hole once broken. */
export function IceTile({
  index,
  value,
  animate,
}: {
  index: number;
  value: number;
  animate: boolean;
}) {
  const state: TileState = tileState(value);
  const progress = crackProgress(value);
  const x = tileCol(index) * TILE;
  const y = tileRow(index) * TILE;
  return (
    <g
      transform={`translate(${x} ${y})`}
      data-testid={`ice-tile-${index}`}
      data-state={state}
      data-progress={progress.toFixed(2)}
      class={`ice-tile ice-tile--${state}${state === "cracked" && animate ? " ice-tile--shake" : ""}`}
    >
      {state === "broken" ? (
        <>
          <rect class="ice-hole" x="0.6" y="0.6" width={TILE - 1.2} height={TILE - 1.2} rx="3" />
          <ellipse class="ice-ripple" cx={TILE / 2} cy={TILE / 2} rx="5.4" ry="4.6" />
          <ellipse
            class="ice-ripple ice-ripple--wide"
            cx={TILE / 2}
            cy={TILE / 2}
            rx="7.2"
            ry="6.2"
          />
        </>
      ) : (
        <>
          <rect class="ice-slab" x="0.6" y="0.6" width={TILE - 1.2} height={TILE - 1.2} rx="3" />
          <path class="ice-bevel" d={`M2.4 ${TILE - 3.4} V2.8 Q2.4 2.4 2.8 2.4 H${TILE - 3.4}`} />
          {state === "cracked" ? (
            <>
              <rect
                class="ice-slab__tint"
                x="0.6"
                y="0.6"
                width={TILE - 1.2}
                height={TILE - 1.2}
                rx="3"
                style={{ opacity: 0.15 + progress * 0.5 }}
              />
              <path
                class="ice-crack"
                d={crackPath(index)}
                style={{ strokeWidth: 0.5 + progress * 0.9 }}
              />
            </>
          ) : null}
        </>
      )}
    </g>
  );
}

/** A round seal pup seen from above, sliding on its belly: head toward `angle`, two flippers, a tail. */
export function Seal({
  seat,
  x,
  y,
  angle,
  fallen,
  testId,
  moving,
}: {
  seat: Seat;
  x: number;
  y: number;
  angle: number;
  fallen: boolean;
  testId: string;
  moving: boolean;
}) {
  const degrees = (angle * 180) / Math.PI;
  return (
    <g
      transform={`translate(${x} ${y})`}
      class={`ice-seal ice-seal--${seat}${fallen ? " ice-seal--fallen" : ""}`}
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-fallen={fallen ? "true" : "false"}
      data-moving={moving ? "true" : "false"}
    >
      <ellipse class="ice-seal__shadow" cx="0.8" cy="1.4" rx="6.4" ry="6" />
      <g transform={`rotate(${degrees.toFixed(1)}) scale(${fallen ? 0.7 : 1})`}>
        <path
          class="ice-seal__flipper"
          d="M-1.6 -4.6 Q-2.8 -8.2 0.6 -7.4 Q1.2 -5.4 0.2 -4Z"
          fill={SEAT_DARK[seat]}
        />
        <path
          class="ice-seal__flipper"
          d="M-1.6 4.6 Q-2.8 8.2 0.6 7.4 Q1.2 5.4 0.2 4Z"
          fill={SEAT_DARK[seat]}
        />
        <path
          class="ice-seal__tail"
          d="M-5 -1.6 Q-9.4 -2.6 -9.6 0 Q-9.4 2.6 -5 1.6Z"
          fill={SEAT_DARK[seat]}
        />
        <ellipse class="ice-seal__body" cx="0" cy="0" rx="6.2" ry="5.6" fill={SEAT_COLOUR[seat]} />
        <ellipse class="ice-seal__belly" cx="-0.6" cy="0.4" rx="3.6" ry="3.2" />
        <circle class="ice-seal__head" cx="5" cy="0" r="3.4" fill={SEAT_COLOUR[seat]} />
        <circle class="ice-seal__eye" cx="6.2" cy="-1.4" r="0.8" />
        <circle class="ice-seal__eye" cx="6.2" cy="1.4" r="0.8" />
        <circle class="ice-seal__nose" cx="8.1" cy="0" r="0.9" />
      </g>
      {fallen ? (
        <>
          <circle class="ice-splash" r="6" />
          <circle class="ice-splash ice-splash--wide" r="9" />
        </>
      ) : null}
    </g>
  );
}

/** The ring pad at the end of the floor, in the seat's colour. */
export function RingPad({ seat, x, y, r }: { seat: Seat; x: number; y: number; r: number }) {
  return (
    <g data-testid={`ice-pad-${seat}`}>
      <circle class="ice-pad" cx={x} cy={y} r={r} style={{ stroke: SEAT_COLOUR[seat] }} />
      <circle
        class="ice-pad__inner"
        cx={x}
        cy={y}
        r={r * 0.6}
        style={{ stroke: SEAT_COLOUR[seat] }}
      />
    </g>
  );
}
