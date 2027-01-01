import type { CarState } from "@city-drive/core";
import { type Corner, tightCorners } from "../track/corners";
import type { Track, TrackPosition } from "../track/track";

/** What the driver should be doing about the next sharp corner. */
export interface CornerCue {
  turn: Corner["turn"];
  /** Metres to where it begins, 0 once in it. */
  metres: number;
  /** `drift` while too quick for the steering alone, `steer` when slow enough for it. */
  action: "ready" | "brake" | "drift" | "steer";
}

/** m/s a corner can be steered round at, and drifted round at. */
const STEER_SPEED = 70 / 3.6;
const DRIFT_SPEED = 90 / 3.6;
/** A little less than the car's brakes can do, m/s^2. */
const BRAKING = 13;
/** Seconds a driver takes to answer. */
const WARN = 0.35;
const READY = { seconds: 2.5, metres: 25 };
/** Start turning this long before the road does. */
const TURN = { seconds: 0.3, metres: 6 };
/** The last of a corner needs no more help. */
const DONE = 0.75;

/** Looks up the road for sharp corners, and says when to brake and when to turn. */
export class CornerGuide {
  private readonly corners: Corner[];
  /** The corner being turned into. What was said about it stands until it is over. */
  private turning: { corner: Corner; action: "drift" | "steer" } | undefined;

  constructor(private readonly track: Track) {
    this.corners = tightCorners(track);
  }

  reset(): void {
    this.turning = undefined;
  }

  /** Called once per step. */
  step(car: CarState, position: TrackPosition): CornerCue | undefined {
    const speed = Math.max(0, car.velocity.x * position.tx + car.velocity.z * position.tz);
    const { length } = this.track;
    for (const corner of this.corners) {
      const into = (position.along - corner.from + length) % length;
      const metres = into < corner.length * DONE ? 0 : length - into;
      if (metres > Math.max(READY.metres, speed * READY.seconds)) continue;
      const { turn } = corner;
      if (metres <= Math.max(TURN.metres, speed * TURN.seconds)) {
        if (this.turning?.corner !== corner)
          this.turning = { corner, action: speed > STEER_SPEED ? "drift" : "steer" };
        return { turn, metres, action: this.turning.action };
      }
      this.turning = undefined;
      const room = (speed * speed - DRIFT_SPEED * DRIFT_SPEED) / (2 * BRAKING) + speed * WARN;
      const brake = speed > DRIFT_SPEED && metres < room;
      return { turn, metres, action: brake ? "brake" : "ready" };
    }
    this.turning = undefined;
    return undefined;
  }
}
