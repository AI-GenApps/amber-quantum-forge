import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import type { SeatId } from "../helpers/index";
import { centreOf, finger, fitOf, line, seatState, signOf, wait } from "./kit";

/** The three putt games share one seat; only the root test id and the shot differ. */
type Style = "side-pull" | "top-pull" | "side-kick";

interface Spec {
  root: string;
  style: Style;
}

const SPECS = {
  8: { root: "putt", style: "side-pull" },
  75: { root: "mini", style: "top-pull" },
  100: { root: "kick", style: "side-kick" },
} as const satisfies Record<number, Spec>;

/** Core numbers the aim depends on (the cores keep them in their configs). */
const PULL_MAX = 56;
const FINGER_RADIUS = 40;
const SIDE_UNITS = 160;
const SIDE_SCALE = 390 / SIDE_UNITS;
const TOP_SCALE = 1.75;
const CHARGE_MS = 1100;
const ANGLES = [42, 50, 36, 58, 46] as const;
const JITTER = [1, 0.92, 1.08, 0.97, 1.04] as const;

const reach = (power: number, style: Style): number =>
  style === "side-kick" ? 85 * power : style === "side-pull" ? 80 * power : 120 * power;

/** Power that lands a 45 degree lob at `units` (side) or rolls a top-down ball to rest at `units`. */
const powerFor = (style: Style, units: number): number => {
  if (style === "side-pull") return Math.sqrt(50 * units) / reach(1, style);
  if (style === "side-kick") return Math.sqrt(62 * units) / reach(1, style);
  return (1.12 * Math.sqrt(2 * 28 * units)) / reach(1, style);
};

/**
 * #8 Putt Shot, #75 Mini Golf, #100 Power Kick Golf: when its seat is to move, a seat presses its
 * ball (or, for the kick, a point on its guide ring), moves the way the game wants and lifts. The
 * first seat estimates the power from the distance to the cup; the second seat of a friend match
 * shoots short and weak on purpose so the lost-hole paths run.
 */
export const putts = (id: 8 | 75 | 100): Drive => {
  const { root, style } = SPECS[id];
  const shots = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const scope = `[data-testid='${root}-${seat}']`;
      const state = await seatState(page, `${root}-${seat}`);
      if (state?.phase !== "playing" || state.turn !== "yours" || state.stage !== "aim") {
        continue;
      }
      const ball = await centreOf(page, `${scope} [data-testid='ball-${seat}']`);
      const target = await centreOf(
        page,
        `${scope} [data-testid='${style === "top-pull" ? "hole" : "cup"}']`,
      );
      if (!ball || !target) continue;
      const n = shots.get(seat) ?? 0;
      shots.set(seat, n + 1);
      const sp = await fitOf(page, `${scope} svg.pt-svg`, 390, 380);
      const s = signOf(seat);
      const toX = s * (target.x - ball.x);
      const toY = s * (target.y - ball.y);
      const loose = seat === "p2" && mode === "friend";
      const jitter = JITTER[n % JITTER.length] ?? 1;
      const angle = ((ANGLES[n % ANGLES.length] ?? 45) * Math.PI) / 180;

      if (style === "side-kick") {
        const units = Math.abs(toX) / (sp * SIDE_SCALE);
        const power = loose ? 0.25 : Math.min(1, powerFor(style, units) * jitter);
        const at = {
          x: ball.x + s * Math.cos(angle) * FINGER_RADIUS,
          y: ball.y - s * Math.sin(angle) * FINGER_RADIUS,
        };
        await finger(cdp, seat, {
          from: at,
          path: line({ dx: 1, dy: 0 }, 2),
          moveMs: 20,
          holdMs: Math.max(220, power * CHARGE_MS),
        });
      } else {
        const units =
          style === "side-pull"
            ? Math.abs(toX) / (sp * SIDE_SCALE)
            : Math.hypot(toX, toY) / (sp * TOP_SCALE);
        const power = loose ? 0.2 : Math.min(1, powerFor(style, units) * jitter);
        const length = Math.max(14, power * PULL_MAX);
        // The ball flies opposite to the pull: a lob goes right and up, a top-down putt towards the hole.
        const back =
          style === "side-pull"
            ? { dx: -Math.cos(angle) * length, dy: Math.sin(angle) * length }
            : {
                dx: (-toX / Math.hypot(toX, toY)) * length,
                dy: (-toY / Math.hypot(toX, toY)) * length,
              };
        await finger(cdp, seat, {
          from: { x: ball.x, y: ball.y },
          path: line(back, 6),
          moveMs: 15,
          holdMs: 100,
        });
      }
      sent += 1;
      await wait(120);
    }
    return sent;
  };
};
