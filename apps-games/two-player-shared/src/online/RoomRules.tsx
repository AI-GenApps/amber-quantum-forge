import { instructions } from "../catalog/loadInstructions";
import type { CatalogEntry } from "../catalog/types";
export function RoomRules({ game }: { game: CatalogEntry | undefined }) {
  return (
    <details>
      <summary>How to play</summary>
      <p>{instructions(game)?.join(" ") ?? game?.rules}</p>
    </details>
  );
}
