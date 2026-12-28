import type { Seat } from "@web-games/two-player-core";
import type { WheelieView } from "@web-games/two-player-core/games/69-wheelie";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { CANVAS } from "./frame";

const AT = { x: CANVAS.width / 2, y: 150 } as const;

/** Sound, buzz and sparks for this seat's own bike: lift-off, the wheel coming down, a loop-out and a full run. */
export function useWheelieFeel(seat: Seat, view: WheelieView, feel: Feel): void {
  const before = useRef<string | null>(null);
  const phase = view.bikes[seat].phase;
  useEffect(() => {
    const prev = before.current;
    before.current = phase;
    if (prev === null || prev === phase) return;
    const at = { seat, ...AT };
    if (phase === "up") feel.emit("tap", at);
    else if (phase === "capped") feel.emit("score", at);
    else if (phase === "over") feel.emit("hit", at);
    else if (phase === "landed" || phase === "missed") feel.emit("miss", at);
  }, [seat, phase, feel]);
}
