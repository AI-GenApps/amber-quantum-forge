import type { Game } from "@repo/duo-protocol";
import { concealed } from "@repo/duo-protocol/games";
import type { QuickState } from "@web-games/two-player-core/games/20-quick-shot";
import type { BowState } from "@web-games/two-player-core/games/50-bow-rush";
import type { CastleState } from "@web-games/two-player-core/games/78-castle-smash";

export const privateInputs = new Set<Game>([
  ...concealed,
  "quick-shot",
  "castle-smash",
  "bow-rush",
]);

export function pendingChoice(slug: Game, game: unknown, phase: unknown) {
  switch (slug) {
    case "quick-shot":
      return (game as QuickState).ranges.p2.lockedX !== null;
    case "castle-smash":
      return (game as CastleState).cannons.p2.held;
    case "bow-rush":
      return (game as BowState).lanes.p2.drawStart !== null;
    default:
      return !!game && typeof game === "object" && "phase" in game && game.phase === phase;
  }
}
