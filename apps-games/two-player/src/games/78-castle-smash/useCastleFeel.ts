import type { Seat } from "@web-games/two-player-core";
import type { CastleView, Soldier } from "@web-games/two-player-core/games/78-castle-smash";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { CANNON_Y, laneY, STAGE, WALL_Y } from "./courtyard";

interface FeelArgs {
  view: CastleView;
  feel: Feel;
  seat: Seat;
  /** The bot's own region makes no sound or buzz. */
  quiet: boolean;
  frame: { scale: number; left: number; top: number };
}

const rival = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/**
 * Sound, buzz, sparks and shake for what this seat's player did or suffered: a shot leaving the
 * cannon, a soldier smashed (points for you), a soldier through the wall (points for the rival).
 */
export function useCastleFeel({ view, feel, seat, quiet, frame }: FeelArgs): void {
  const seen = useRef({
    shots: view.cannon.shots,
    own: view.points[seat],
    foe: view.points[rival(seat)],
    soldiers: view.incoming as readonly Soldier[],
  });
  const lastFrame = useRef(frame);
  lastFrame.current = frame;

  useEffect(() => {
    const before = seen.current;
    const at = (x: number, y: number) => {
      const now = lastFrame.current;
      return { seat, x: now.left + x * now.scale, y: now.top + y * now.scale };
    };
    const foe = view.points[rival(seat)];
    seen.current = {
      shots: view.cannon.shots,
      own: view.points[seat],
      foe,
      soldiers: view.incoming,
    };
    if (quiet) return;
    if (view.cannon.shots > before.shots) feel.emit("tap", at(STAGE.width / 2, CANNON_Y - 40));
    if (view.points[seat] > before.own) {
      const gone = before.soldiers.find((s) => !view.incoming.some((n) => n.id === s.id));
      feel.emit("score", at(STAGE.width / 2, gone ? laneY(gone.dist) - 14 : laneY(150)));
    }
    if (foe > before.foe) feel.emit("hit", at(STAGE.width / 2, WALL_Y + 16));
  }, [view, feel, seat, quiet]);
}
