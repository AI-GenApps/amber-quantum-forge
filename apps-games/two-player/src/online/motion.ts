import type { Action } from "@repo/duo-protocol";
import type { HockeyView, Point } from "@web-games/two-player-core/games/73-air-hockey";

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
