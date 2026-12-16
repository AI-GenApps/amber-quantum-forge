import { VIEW_W } from "./frame";

const WIDTH = 170;
export const BAR_X = (VIEW_W - WIDTH) / 2;

/** A thin bar under the course: how hard the armed shot is (or how far the charge has climbed). */
export function PowerBar({
  y,
  power,
  seat,
  live,
}: {
  y: number;
  power: number;
  seat: "p1" | "p2";
  live: boolean;
}) {
  const level = Math.min(1, Math.max(0, power));
  return (
    <g
      data-testid="power-bar"
      data-power={level.toFixed(2)}
      data-live={live ? "true" : "false"}
      opacity={live ? 1 : 0.35}
    >
      <rect x={BAR_X} y={y} width={WIDTH} height="7" rx="3.5" class="pt-bar__track" />
      <rect
        x={BAR_X}
        y={y}
        width={WIDTH * level}
        height="7"
        rx="3.5"
        class={level >= 0.98 ? "pt-bar__fill pt-bar__fill--full" : "pt-bar__fill"}
        fill={
          level >= 0.98
            ? undefined
            : seat === "p1"
              ? "var(--duo-red, #ff6b57)"
              : "var(--duo-blue, #4f9dff)"
        }
      />
    </g>
  );
}
