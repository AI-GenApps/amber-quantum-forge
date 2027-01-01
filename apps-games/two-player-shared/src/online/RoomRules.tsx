import { instructions } from "../catalog/loadInstructions";
import type { CatalogEntry } from "../catalog/types";
import { onlineText } from "./messages/online";
export function RoomRules({ game }: { game: CatalogEntry | undefined }) {
  return (
    <details>
      <summary>{onlineText.howToPlay}</summary>
      <p>{instructions(game)?.join(" ")}</p>
    </details>
  );
}
