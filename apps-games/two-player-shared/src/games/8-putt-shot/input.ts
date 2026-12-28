import type { GestureSink } from "@web-games/two-player-core";
import type { InputStyle, PuttAction } from "@web-games/two-player-core/games/8-putt-shot";
import { useMemo } from "preact/hooks";
import { useSeatSink } from "../../input";
import { distance, GRAB_RADIUS, type Pt } from "./frame";

/** What a seat's input needs from the view, read at touch time through a ref. */
export interface InputNow {
  /** The seat to move, playing, not a bot. */
  readonly live: boolean;
  /** Seat pixel of the seat's own ball, or null when the picture is not placed yet. */
  readonly ballAt: () => Pt | null;
  /** True when a press here (seat pixels) may start a kick: below the hud. */
  readonly pressOk: (point: Pt) => boolean;
}

export type Latest = { current: InputNow };
export type Submit = (action: PuttAction) => boolean;

const offset = (from: Pt, to: Pt): { dx: number; dy: number } => ({
  dx: to.x - from.x,
  dy: to.y - from.y,
});

/**
 * Pull to hit: press on or near the ball, drag back, lift to shoot. One finger; the pull is the
 * drag since the press, in the seat's own frame, as the core wants it.
 */
const pullSink = (latest: Latest, submit: Submit): GestureSink => {
  let active: number | null = null;
  let anchor: Pt = { x: 0, y: 0 };
  return {
    down: (id, point) => {
      const now = latest.current;
      if (active !== null || !now.live) return;
      const ball = now.ballAt();
      if (!ball || distance(ball, point) > GRAB_RADIUS) return;
      if (!submit({ type: "aim", dx: 0, dy: 0 })) return;
      active = id;
      anchor = point;
    },
    move: (id, point) => {
      if (id === active) submit({ type: "aim", ...offset(anchor, point) });
    },
    up: (id) => {
      if (id !== active) return;
      active = null;
      submit({ type: "release" });
    },
    cancel: (id) => {
      if (id !== active) return;
      active = null;
      submit({ type: "cancel" });
    },
  };
};

/**
 * Angle and charge: press anywhere below the hud, the finger's place around the ball sets the
 * angle, holding charges the power, lifting kicks. One finger.
 */
const kickSink = (latest: Latest, submit: Submit): GestureSink => {
  let active: number | null = null;
  const aim = (point: Pt): boolean => {
    const ball = latest.current.ballAt();
    return ball !== null && submit({ type: "aim", ...offset(ball, point) });
  };
  return {
    down: (id, point) => {
      const now = latest.current;
      if (active !== null || !now.live || !now.pressOk(point)) return;
      if (!aim(point) || !submit({ type: "hold" })) return;
      active = id;
    },
    move: (id, point) => {
      if (id === active) aim(point);
    },
    up: (id) => {
      if (id !== active) return;
      active = null;
      submit({ type: "release" });
    },
    cancel: (id) => {
      if (id !== active) return;
      active = null;
      submit({ type: "cancel" });
    },
  };
};

/** Hands the seat the gesture sink of its game's input style; a bot's seat takes no touches. */
export const usePuttInput = (
  style: InputStyle,
  isBot: boolean,
  latest: Latest,
  submit: Submit,
): void => {
  const sink = useMemo<GestureSink | null>(
    () => (isBot ? null : style === "pull" ? pullSink(latest, submit) : kickSink(latest, submit)),
    [style, isBot, latest, submit],
  );
  useSeatSink(sink);
};
