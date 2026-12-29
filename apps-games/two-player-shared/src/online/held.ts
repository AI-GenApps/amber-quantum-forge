import type { Game, Seat } from "@repo/duo-protocol";
import type { MatchRunner } from "@web-games/two-player-core";
import type { CashView } from "@web-games/two-player-core/games/105-cash-grab";

type Controls = Pick<MatchRunner<unknown, unknown, unknown>, "submit" | "view">;

export function releaseHeld(game: Game, runner: Controls, seat: Seat) {
  switch (game) {
    case "cash-grab": {
      const view = runner.view(seat) as CashView;
      for (const { id } of view.fingers) runner.submit(seat, { type: "up", id });
      break;
    }
    case "pinball-duel":
      for (const side of ["left", "right"])
        runner.submit(seat, { type: "flip", seat, side, down: false });
      break;
    case "tank-duel":
      for (const stick of ["move", "aim"]) runner.submit(seat, { type: "release", stick });
      break;
    case "splat-race":
      runner.submit(seat, { type: "stick", x: 0, y: 0 });
      break;
    case "hoops-duel":
      runner.submit(seat, { type: "steer", x: 0, y: 0 });
      break;
    case "track-racers":
      runner.submit(seat, { type: "throttle", on: false });
      break;
    case "wheelie":
      runner.submit(seat, { type: "hold", throttle: false, brake: false });
      break;
    case "cheese-dash":
      runner.submit(seat, { type: "press", down: false });
      break;
    case "castle-smash":
      runner.submit(seat, { type: "charge", on: false });
      break;
    case "car-clash":
      runner.submit(seat, { type: "drive", seat, on: false });
      break;
    case "spinner-bowl":
    case "mini-soccer":
    case "ice-waddle":
      runner.submit(seat, { type: "release", seat });
      break;
    case "bullseye-bow":
    case "dart-board":
    case "snow-fight":
    case "flick-soccer":
    case "putt-shot":
    case "carrom":
    case "pool-8":
    case "sling-puck":
    case "bow-rush":
      runner.submit(seat, { type: "cancel" });
      break;
    case "air-hockey":
    case "brick-rally":
    case "table-tennis":
    case "crab-volley":
    case "cracking-ice":
    case "circuit-cars":
    case "beetle-ball":
    case "cop-and-robber":
    case "crown-chase":
    case "bumper-arena":
    case "star-catcher":
    case "beach-ball":
      runner.submit(seat, { type: "release" });
  }
}
