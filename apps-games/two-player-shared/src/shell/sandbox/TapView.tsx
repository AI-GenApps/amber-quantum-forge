import type { GestureSink } from "@web-games/two-player-core";
import { useMemo } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import type { TapAction, TapView } from "./tap";

/** One seat of the tap race: a big pad that counts every finger that lands on it. */
export function TapSeat({ seat, view, submit, feel, isBot, phase }: SeatProps<TapView, TapAction>) {
  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (submit({ type: "tap" })) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const mine = view.taps[seat];
  const other = view.taps[seat === "p1" ? "p2" : "p1"];
  return (
    <div class={`sandbox-pad sandbox-pad--${seat}`} data-testid={`pad-${seat}`} data-phase={phase}>
      <p class="sandbox-pad__count" data-testid={`taps-${seat}`}>
        {mine}
      </p>
      <p class="sandbox-pad__label">{isBot ? "Bot taps here" : `Tap! First to ${view.target}`}</p>
      <svg class="sandbox-pad__meter" viewBox="0 0 100 6" aria-hidden="true">
        <rect x="0" y="0" width="100" height="6" rx="3" class="sandbox-pad__track" />
        <rect
          x="0"
          y="0"
          width={(mine / view.target) * 100}
          height="6"
          rx="3"
          class="sandbox-pad__fill"
        />
      </svg>
      <p class="sandbox-pad__other">Rival {other}</p>
    </div>
  );
}
