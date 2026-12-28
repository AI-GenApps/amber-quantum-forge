import type { Point } from "@web-games/two-player-core";

export interface ChopsticksProps {
  /** Where the tips rest, as the middle of the pair. */
  rest: Point;
  /** Where the tips pinch when reaching, or null at rest. */
  target: Point | null;
  /** 0 (at rest) to 1 (pinching the target). */
  amount: number;
  base: Point;
  /** True while the seat is locked out of tapping. */
  locked: boolean;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A pair of butter chopsticks with a seat-colour tip, drawn from the screen edge toward the ring. */
export function Chopsticks({ rest, target, amount, base, locked }: ChopsticksProps) {
  const aim = target ?? rest;
  const t = target === null ? 0 : amount;
  const open = lerp(9, 1.5, t);
  const tips = [-1, 1].map((side) => ({
    side,
    x: lerp(rest.x, aim.x, t) + side * open,
    y: lerp(rest.y, aim.y, t),
  }));
  return (
    <g
      class={locked ? "sushi-sticks sushi-sticks--locked" : "sushi-sticks"}
      data-testid="chopsticks"
    >
      {tips.map((tip) => (
        <g key={tip.side}>
          <line class="sushi-stick" x1={base.x + tip.side * 20} y1={base.y} x2={tip.x} y2={tip.y} />
          <line
            class="sushi-stick__tip"
            x1={lerp(tip.x, base.x + tip.side * 20, 0.12)}
            y1={lerp(tip.y, base.y, 0.12)}
            x2={tip.x}
            y2={tip.y}
          />
        </g>
      ))}
    </g>
  );
}
