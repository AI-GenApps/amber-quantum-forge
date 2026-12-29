import type { Action, Seat } from "@repo/duo-protocol";
import type { MatchRunner } from "@web-games/two-player-core";
import type { HockeyView, Point } from "@web-games/two-player-core/games/73-air-hockey";
import type { CashView } from "@web-games/two-player-core/games/105-cash-grab";

export class PaddleStream {
  private latest: Action | null = null;
  private dirty = false;
  private last = -Infinity;
  private expires = Infinity;
  hold(action: Action) {
    this.latest = action;
    this.dirty = true;
  }
  sample(now: number) {
    if (!this.latest || now - this.last < (this.dirty ? 1000 / 60 : 100)) return null;
    this.last = now;
    this.dirty = false;
    return this.latest;
  }
  received(now: number, held: boolean) {
    this.expires = held ? now + 350 : Infinity;
  }
  expired(now: number) {
    if (now < this.expires) return false;
    this.expires = Infinity;
    return true;
  }
  clear() {
    this.latest = null;
    this.expires = Infinity;
    this.last = -Infinity;
  }
}

export class GuestMotion {
  private streams = new Map<number | undefined, PaddleStream>();

  update(action: Action, moving: boolean) {
    const id = "id" in action && typeof action.id === "number" ? action.id : undefined;
    if (!moving) {
      this.streams.delete(id);
      return;
    }
    const stream = this.streams.get(id) ?? new PaddleStream();
    stream.hold(action);
    this.streams.set(id, stream);
  }

  flush(now: number, send: (action: Action) => void) {
    for (const stream of this.streams.values()) {
      const sample = stream.sample(now);
      if (sample) send(sample);
    }
  }

  clear() {
    this.streams.clear();
  }
}

export function releaseCashTouches(runner: MatchRunner<unknown, unknown, unknown>) {
  for (const seat of ["p1", "p2"] as const) {
    const view = runner.view(seat) as CashView;
    for (const { id } of view.fingers) runner.submit(seat, { type: "up", id });
  }
}

export function interpolate(a: HockeyView, b: HockeyView, elapsed: number): HockeyView {
  const ratio = Math.min(1, Math.max(0, elapsed / 50));
  if (b.tick <= a.tick || b.tick - a.tick > 9 || b.scorer || b.events.includes("reserve")) return b;
  const blend = (from: Point, to: Point) => ({
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio,
  });
  return {
    ...b,
    puck: { ...b.puck, ...blend(a.puck, b.puck) },
    own: { ...b.own, ...blend(a.own, b.own) },
    rival: blend(a.rival, b.rival),
  };
}

export function releaseHeld(runner: MatchRunner<unknown, unknown, unknown>, seat: Seat) {
  const releases: unknown[] = [
    { type: "release" },
    { type: "release", seat },
    { type: "release", stick: "move" },
    { type: "release", stick: "aim" },
    { type: "press", down: false },
    { type: "charge", on: false },
    { type: "throttle", on: false },
    { type: "hold", throttle: false, brake: false },
    { type: "drive", seat, on: false },
  ];
  for (const item of releases) runner.submit(seat, item);
}
