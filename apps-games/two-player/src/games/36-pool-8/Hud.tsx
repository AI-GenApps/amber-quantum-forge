import type { PoolView } from "@web-games/two-player-core/games/36-pool-8";
import { GROUP_SIZE } from "@web-games/two-player-core/games/36-pool-8";
import { rivalOf, SEAT_COLOUR } from "./field";

const Dots = ({ left, colour, who }: { left: number; colour: string; who: string }) => (
  <span class={`pool-dots pool-dots--${who}`} data-left={left} data-testid={`pool-left-${who}`}>
    {Array.from({ length: GROUP_SIZE }, (_, i) => (
      <i
        key={i}
        class={i < left ? "pool-dot" : "pool-dot pool-dot--gone"}
        style={{ background: i < left ? colour : undefined }}
      />
    ))}
  </span>
);

/** Balls left in each group as a row of dots, this seat's group first; it fills the strip above the table. */
export function Hud({ view }: { view: PoolView }) {
  const seat = view.you;
  return (
    <div class="pool__hud" data-testid={`pool-hud-${seat}`}>
      <Dots left={view.left[seat]} colour={SEAT_COLOUR[seat]} who="own" />
      <span
        class="pool-black"
        data-testid={`pool-black-${seat}`}
        data-left={view.balls.some((b) => b.group === "black" && !b.potted) ? "1" : "0"}
      />
      <Dots left={view.left[rivalOf(seat)]} colour={SEAT_COLOUR[rivalOf(seat)]} who="rival" />
    </div>
  );
}
