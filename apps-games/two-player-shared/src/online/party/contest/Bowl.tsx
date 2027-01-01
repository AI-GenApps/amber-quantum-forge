import type { ContestView } from "@repo/duo-protocol/table";
import { createRng } from "@web-games/kit/rng";
import {
  isRollSwipe,
  isSettled,
  PIN_SLOTS,
  ROLL_CAP_STEPS,
  type RollSim,
  rollParams,
  startRoll,
  stepRoll,
} from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { placeBall } from "../../../games/79-ten-pin-bowling/geometry";
import { Lane } from "../../../games/79-ten-pin-bowling/Lane";
import { rollOf, type Sample } from "../../../games/79-ten-pin-bowling/swipe";
import { screenText } from "./messages/screen";
import "../../../games/79-ten-pin-bowling/bowling.css";
import type { PlayProps } from "./display";

type View = Extract<ContestView, { game: "ten-pin-bowling" }>;
type Shot = NonNullable<View["last"]>;
export function Bowl({ view: v, seq, send }: PlayProps<View>) {
  const [sim, set] = useState<RollSim | null>(null);
  const [x, place] = useState(0);
  const origin = useRef(0);
  const samples = useRef<Sample[]>([]);
  const played = useRef(seq);
  const frame = useRef(0);
  function replay(shot: Shot, id: number) {
    played.current = id;
    cancelAnimationFrame(frame.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(null);
      return;
    }
    let current = startRoll(shot.before, rollParams(shot.swipe));
    const rng = createRng(0),
      start = performance.now();
    let steps = 0;
    function tick() {
      const target = Math.min(ROLL_CAP_STEPS, Math.floor((performance.now() - start) * 0.12));
      while (steps < target && !isSettled(current)) {
        current = stepRoll(current, rng);
        steps++;
      }
      set(current);
      if (isSettled(current) || steps >= ROLL_CAP_STEPS)
        frame.current = requestAnimationFrame(() => set(null));
      else frame.current = requestAnimationFrame(tick);
    }
    tick();
  }
  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);
  useLayoutEffect(() => {
    if (seq < played.current) {
      played.current = seq;
      cancelAnimationFrame(frame.current);
      set(null);
    } else if (seq > played.current && v.last) replay(v.last, seq);
    place(0);
    samples.current = [];
  }, [seq]);
  const pins = sim
    ? sim.pins.filter((p) => p.present).map((p) => ({ ...p, standing: !p.down }))
    : PIN_SLOTS.flatMap((p, slot) => (v.standing[slot] ? [{ ...p, slot, standing: true }] : []));
  const sample = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  return (
    <svg
      class="contest-lane"
      viewBox="0 0 100 410"
      data-rolling={!!sim}
      role="img"
      aria-label={screenText.lane}
      onPointerDown={(e) => {
        if (!send || sim || !e.isPrimary) return;
        const box = e.currentTarget.getBoundingClientRect();
        origin.current = placeBall((390 * (e.clientX - box.left)) / box.width);
        place(origin.current);
        samples.current = [sample(e)];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.isPrimary && samples.current.length) samples.current.push(sample(e));
      }}
      onPointerCancel={() => {
        samples.current = [];
        place(0);
      }}
      onPointerUp={(e) => {
        if (!send || !e.isPrimary || !samples.current.length) return;
        const swipe = rollOf(origin.current, [...samples.current, sample(e)]);
        samples.current = [];
        if (swipe && isRollSwipe(swipe) && send(swipe))
          replay({ seat: v.turn!, before: v.standing, pins: 0, swipe }, seq + 1);
        place(0);
      }}
    >
      <Lane
        testid="room-lane"
        seat="p1"
        pins={pins}
        ball={sim?.ball ?? null}
        restX={x}
        scale={2}
        cx={50}
        foulY={385}
        lit={!sim}
        dim={false}
        still={false}
        sweeping={false}
        detail
      />
    </svg>
  );
}
