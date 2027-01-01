import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  HALF,
  type HockeyAction,
  type HockeyView,
  MOUTH_LEFT,
} from "@web-games/two-player-core/games/73-air-hockey";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { seatName } from "../../shell/seats";
import { SEAT_COLOUR } from "./colours";
import { frameFor, toPixel, toRink, viewBoxOf } from "./frame";
import { text } from "./messages";
import { Paddle, Puck, RinkFloor } from "./Rink";
import "./hockey.css";

/** Earlier puck positions kept for the trail. */
const TRAIL = 6;

/** The pointer that drives the paddle, as a gesture sink in the seat's own frame. */
const makeSink = (
  frame: ReturnType<typeof frameFor>,
  online: boolean,
  submit: (action: HockeyAction) => boolean,
): GestureSink => {
  let active: number | null = null;
  const send = (point: Point): void => {
    const target = toRink(frame, point);
    submit({ type: "move", x: target.x, y: target.y });
  };
  const lift = (id: number): void => {
    if (id !== active) return;
    active = null;
    submit({ type: "release" });
  };
  return {
    down(id, point) {
      // One finger per seat: a second finger in the same half is ignored.
      if (active !== null || (online && toRink(frame, point).y < HALF)) return;
      active = id;
      send(point);
    },
    move(id, point) {
      if (id === active) send(point);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** Remembers the last few puck positions while motion is allowed. */
const useTrail = (view: HockeyView, enabled: boolean): readonly Point[] => {
  const trail = useRef<Point[]>([]);
  const seen = useRef(-1);
  if (!enabled) {
    trail.current = [];
  } else if (view.tick !== seen.current) {
    if (view.tick < seen.current) trail.current = [];
    seen.current = view.tick;
    const last = trail.current[trail.current.length - 1];
    // Sample every few steps so the trail is spread out rather than a smear.
    if (!last || Math.hypot(last.x - view.puck.x, last.y - view.puck.y) > 2.4) {
      trail.current = [...trail.current, { x: view.puck.x, y: view.puck.y }].slice(-TRAIL);
    }
  }
  return trail.current;
};

/** One seat of Air Hockey: its half of the rink, the paddles and the puck, drawn upright. */
export function HockeySeat({
  seat,
  view,
  phase,
  isBot,
  submit,
  size,
  online,
  feel,
  reducedMotion,
}: SeatProps<HockeyView, HockeyAction>) {
  const { width, height } = size;
  const frame = useMemo(
    () => frameFor({ width, height }, online === true),
    [width, height, online],
  );
  const sink = useMemo(
    () => (isBot ? null : makeSink(frame, online === true, submit)),
    [isBot, frame, online, submit],
  );
  useSeatSink(sink);

  // Sound, buzz and sparks for what happened in the last step; the first seat reports for both.
  const spoken = useRef(-1);
  useEffect(() => {
    if (seat !== "p1" || view.tick === spoken.current) return;
    spoken.current = view.tick;
    const at = toPixel(frame, view.puck);
    for (const event of view.events) {
      if (event === "paddle") feel.emit("tap", { seat, x: at.x, y: at.y });
      else if (event === "goal") feel.emit("hit", { seat, x: at.x, y: at.y });
    }
  }, [seat, view.tick, view.events, view.puck, frame, feel]);

  const trail = useTrail(view, !reducedMotion);
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const playing = phase === "playing";
  // The hint teaches the first drag only.
  const dragged = useRef(false);
  if (view.own.held) dragged.current = true;
  const hint = isBot ? seatText.bot : !playing || dragged.current ? "" : text.drag;
  // It sits in the corner beside the goal mouth, never across it.
  const besideGoal = toPixel(frame, { x: MOUTH_LEFT, y: 0 }).x;

  return (
    <div
      class={`hockey hockey--${seat}`}
      data-testid={`hockey-${seat}`}
      data-reduced={reducedMotion ? "true" : "false"}
      data-phase={phase}
    >
      <svg
        class="hockey__rink"
        viewBox={viewBoxOf(frame)}
        preserveAspectRatio="none"
        role="img"
        aria-label={fill(text.rink, { name: seatName(seat) })}
      >
        <RinkFloor view={view} />
        <Paddle
          x={view.rival.x}
          y={view.rival.y}
          colour={SEAT_COLOUR[rivalSeat]}
          testId={`paddle-rival-${seat}`}
        />
        <Paddle
          x={view.own.x}
          y={view.own.y}
          colour={SEAT_COLOUR[seat]}
          held={view.own.held}
          testId={`paddle-own-${seat}`}
        />
        <Puck x={view.puck.x} y={view.puck.y} trail={trail} />
      </svg>
      <GameHint
        class={online === true ? "" : "hockey__hint"}
        style={{ "--hockey-corner": `${Math.floor(besideGoal)}px` }}
        data-testid={`hint-${seat}`}
      >
        {hint}
      </GameHint>
    </div>
  );
}
