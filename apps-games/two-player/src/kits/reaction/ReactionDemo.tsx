import { createRng } from "@web-games/kit";
import {
  createCueScheduler,
  type ReactionRound,
  tickClock,
  ticksToMs,
} from "@web-games/two-player-core/kits/reaction";
import { useMemo, useRef, useState } from "preact/hooks";
import { CueLight } from "./CueLight";
import { ReactionReadout } from "./ReactionReadout";

const reactionMs = (round: ReactionRound, seat: "p1" | "p2"): number | null => {
  const ticks = round.reaction[seat];
  return ticks === null ? null : ticksToMs(ticks);
};

export interface ReactionDemoProps {
  seed?: number;
}

/**
 * The reaction kit on one screen: arm a round, advance time, and press for either seat. Time is a
 * plain step counter driven by the buttons, so it runs the same on every device. Not part of the catalog.
 */
export function ReactionDemo({ seed = 1 }: ReactionDemoProps) {
  const tick = useRef(0);
  const scheduler = useMemo(
    () =>
      createCueScheduler({
        rng: createRng(seed),
        clock: tickClock(() => tick.current),
        delay: { min: 30, max: 90 },
      }),
    [seed],
  );
  const [round, setRound] = useState<ReactionRound>(scheduler.round());
  const refresh = () => setRound(scheduler.round());
  const advance = (steps: number) => {
    tick.current += steps;
    scheduler.poll();
    refresh();
  };
  return (
    <section class="reaction-demo" data-testid="reaction-demo" data-phase={round.phase}>
      {(["p2", "p1"] as const).map((seat) => (
        <div key={seat} class={`reaction-demo__seat reaction-demo__seat--${seat}`}>
          <CueLight
            phase={round.phase}
            falseStart={round.falseStarts[seat] > 0}
            won={round.winner === seat}
          />
          <ReactionReadout ms={reactionMs(round, seat)} />
          <button
            type="button"
            class="duo-button duo-button--primary"
            data-testid={`press-${seat}`}
            onClick={() => {
              scheduler.press(seat);
              refresh();
            }}
          >
            Press
          </button>
        </div>
      ))}
      <button
        type="button"
        class="duo-button"
        data-testid="arm"
        onClick={() => {
          scheduler.arm();
          refresh();
        }}
      >
        Arm
      </button>
      <button type="button" class="duo-button" data-testid="advance" onClick={() => advance(15)}>
        +15 steps
      </button>
    </section>
  );
}
