import type { Seat } from "@web-games/two-player-core";
import { sprite } from "../../themes/sprites";
import type { Box, Side } from "./geometry";

/** Checkers shown at full size on a point before the stack squeezes together. */
const FULL_SIZE = 5;

export interface Spot2 {
  readonly x: number;
  readonly y: number;
}

/** Centres of `count` checkers lined up along a wedge from its base edge toward its tip. */
export const rowCentres = (box: Box, side: Side, count: number, r: number): Spot2[] => {
  const room = box.w - r * 2 - 6;
  const step = count <= 1 ? 0 : Math.min(r * 2 + 1, room / (count - 1));
  const start = side === "left" ? box.x + r + 3 : box.x + box.w - r - 3;
  const dir = side === "left" ? 1 : -1;
  return Array.from({ length: count }, (_, i) => ({
    x: start + dir * step * i,
    y: box.y + box.h / 2,
  }));
};

/** Centres of `count` checkers stacked on the bar, growing away from the middle line. */
export const barCentres = (box: Box, own: boolean, count: number, r: number): Spot2[] => {
  const room = box.h - r * 2 - 4;
  const step = count <= 1 ? 0 : Math.min(r * 2 + 1, room / (count - 1));
  const start = own ? box.y + r + 3 : box.y + box.h - r - 3;
  const dir = own ? 1 : -1;
  return Array.from({ length: count }, (_, i) => ({
    x: box.x + box.w / 2,
    y: start + dir * step * i,
  }));
};

export interface CheckerProps {
  owner: Seat;
  x: number;
  y: number;
  r: number;
  lifted?: boolean;
  label?: string;
}

/**
 * One checker, drawn in code: a round disc with a different inner mark per side, so the two sides
 * differ in shape as well as colour (Red a solid dot, Blue an open ring).
 */
export function Checker({ owner, x, y, r, lifted = false, label }: CheckerProps) {
  const href = sprite("26-backgammon", owner);
  return (
    <g
      class={`bg-checker bg-checker--${owner}${lifted ? " bg-checker--lifted" : ""}`}
      transform={`translate(${x} ${y})`}
    >
      {href ? (
        <image href={href} x={-r * 1.2} y={-r * 1.2} width={r * 2.4} height={r * 2.4} />
      ) : (
        <>
          <circle r={r} class="bg-checker__disc" />
          <circle r={r * 0.78} class="bg-checker__face" />
          {owner === "p1" ? (
            <circle r={r * 0.3} class="bg-checker__dot" />
          ) : (
            <circle r={r * 0.46} class="bg-checker__ring" />
          )}
        </>
      )}
      {label === undefined ? null : (
        <text class="bg-checker__count" y={r * 0.36} text-anchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}

export interface StackProps {
  owner: Seat;
  centres: readonly Spot2[];
  r: number;
  /** Lift the top checker (it is in the hand). */
  liftTop?: boolean;
  /** Hide the top checker (a ghost carries it). */
  hideTop?: boolean;
  testId: string;
}

/** The checkers of one place, with a count on the top one when the stack is tall. */
export function Stack({ owner, centres, r, liftTop = false, hideTop = false, testId }: StackProps) {
  const total = centres.length;
  const shown = hideTop ? total - 1 : total;
  return (
    <g data-testid={testId} data-owner={owner} data-count={total}>
      {centres.slice(0, shown).map((c, i) => (
        <Checker
          key={i}
          owner={owner}
          x={c.x}
          y={c.y}
          r={r}
          lifted={liftTop && i === total - 1}
          {...(i === total - 1 && total > FULL_SIZE ? { label: String(total) } : {})}
        />
      ))}
    </g>
  );
}
