import type { Seat } from "@web-games/two-player-core";
import type { BeetleView } from "@web-games/two-player-core/games/52-beetle-ball";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, toPixels } from "./frame";

/** Sound, buzz and sparks for this seat's own side: a scare from a mite, a bump on the ball, a goal. */
export function useBeetleFeel(seat: Seat, view: BeetleView, frame: Frame, feel: Feel, on: boolean) {
  const seen = useRef<{ stun: number; result: string; speed: number; tick: number } | null>(null);
  useEffect(() => {
    const speed = Math.hypot(view.ball.vx, view.ball.vy);
    const next = { stun: view.me.stun, result: String(view.result), speed, tick: view.tick };
    const prev = seen.current;
    seen.current = next;
    if (!on || !prev || next.tick < prev.tick) return;
    const me = toPixels(frame, view.me);
    const ball = toPixels(frame, view.ball);
    if (next.stun > 0 && prev.stun === 0) feel.emit("hit", { seat, ...me });
    if (next.result !== prev.result && view.result !== null) {
      if (view.result === seat) feel.emit("score", { seat, ...ball });
      else if (view.result !== "draw") feel.emit("miss");
    } else if (
      next.speed > prev.speed + 8 &&
      Math.hypot(view.me.x - view.ball.x, view.me.y - view.ball.y) < 13
    ) {
      feel.emit("tap", { seat, ...ball });
    }
  }, [seat, view, frame, feel, on]);
}
