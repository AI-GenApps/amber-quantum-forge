import type { ContestView } from "@repo/duo-protocol/table";
import {
  AUTO_RELEASE_STEPS,
  MIN_DRAG,
  segmentAt,
  sightBase,
  swayAt,
} from "@web-games/two-player-core/games/23-dart-board";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { Board } from "../../../games/23-dart-board/Board";
import { Sight, StuckDart } from "../../../games/23-dart-board/Marks";
import { screenText } from "./messages/screen";
import "../../../games/23-dart-board/dartBoard.css";
import type { PlayProps } from "./display";

type View = Extract<ContestView, { game: "dart-board" }>;
type Point = { x: number; y: number };
export function Darts({ view: v, send, seq }: PlayProps<View>) {
  const [sight, aim] = useState<Point | null>(null),
    [prediction, land] = useState<{ view: View; point: Point } | null>(null);
  const pending = prediction?.view === v ? prediction.point : null;
  const press = useRef<{
    x: number;
    y: number;
    dx: number;
    dy: number;
    travel: number;
    start: number;
  } | null>(null);
  const frame = useRef(0);
  const initial = useRef(seq);
  const start = useRef(performance.now());
  function cancel() {
    press.current = null;
    cancelAnimationFrame(frame.current);
    aim(null);
  }
  useLayoutEffect(() => {
    start.current = performance.now();
    land(null);
    return cancel;
  }, [seq, !!send]);
  function update(release: boolean) {
    const p = press.current;
    if (!p) return;
    const now = performance.now();
    const age = Math.floor((now - start.current) * 0.06) % 5184001;
    const held = Math.min(age, AUTO_RELEASE_STEPS, Math.floor((now - p.start) * 0.06));
    const { dx, dy, travel } = p,
      base = sightBase(dx, dy),
      sway = swayAt(v.phase, age, held);
    const point = { x: base.x + sway.x, y: base.y + sway.y };
    if (release || held === AUTO_RELEASE_STEPS) {
      cancel();
      if (travel >= MIN_DRAG && send?.({ type: "dart", dx, dy, travel, held, age }))
        land({ view: v, point });
    } else {
      aim(point);
      frame.current = requestAnimationFrame(() => update(false));
    }
  }
  function move(e: PointerEvent) {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    p.dx = e.clientX - p.x;
    p.dy = e.clientY - p.y;
    p.travel = Math.max(p.travel, Math.hypot(p.dx, p.dy));
  }
  const darts = (sight || pending) && v.thrower !== v.turn ? [] : v.darts;
  const shown = pending
    ? [...darts, { ...pending, value: segmentAt(pending).value, bust: false }]
    : darts;
  return (
    <svg
      class="contest-darts"
      role="img"
      aria-label={screenText.dartBoard}
      viewBox="15 -4 360 360"
      onPointerDown={(e) => {
        if (!send || pending || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = {
          x: e.clientX,
          y: e.clientY,
          dx: 0,
          dy: 0,
          travel: 0,
          start: performance.now(),
        };
        update(false);
      }}
      onPointerMove={move}
      onPointerCancel={cancel}
      onPointerUp={(e) => {
        if (e.isPrimary) {
          move(e);
          update(true);
        }
      }}
    >
      <Board />
      {shown.map((p, i) => (
        <StuckDart
          key={(pending ? seq + 1 : seq) - shown.length + i}
          dart={{ ...p, index: i, seat: "p1", sudden: !!v.attempt }}
          voided={!!shown.at(-1)?.bust}
          fresh={i === shown.length - 1}
          still={
            (!pending && seq === initial.current) ||
            matchMedia("(prefers-reduced-motion: reduce)").matches
          }
        />
      ))}
      {sight && <Sight at={sight} own />}
    </svg>
  );
}
