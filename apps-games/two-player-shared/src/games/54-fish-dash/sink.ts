import type { GestureSink } from "@web-games/two-player-core";
import type { SteerAction } from "@web-games/two-player-core/games/54-fish-dash";
import { type Frame, laneXAt } from "./frame";

export interface SteerSink {
  sink: GestureSink;
  /** The lane x the finger last asked for, or null before the first touch: replayed when the countdown ends. */
  target(): number | null;
}

/**
 * The finger's x sets the fish's target straight away; lifting leaves the target where it was.
 * One finger steers (the first down); a second finger in the seat is ignored.
 */
export const makeSteerSink = (
  submit: (action: SteerAction) => boolean,
  frame: () => { frame: Frame; width: number },
  onTouch: () => void,
): SteerSink => {
  let finger: number | null = null;
  let target: number | null = null;
  const steer = (px: number): void => {
    const { frame: f, width } = frame();
    const x = Math.round(laneXAt(f, px, width) * 10) / 10;
    if (x === target) return;
    target = x;
    submit({ type: "steer", x });
  };
  const lift = (id: number): void => {
    if (id === finger) finger = null;
  };
  return {
    target: () => target,
    sink: {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        onTouch();
        steer(point.x);
      },
      move(id, point) {
        if (id === finger) steer(point.x);
      },
      up: lift,
      cancel: lift,
    },
  };
};
