import { TileFace } from "../board/Tile";
import { tierName } from "../board/tiers";

export type DiagramPart = number | "->" | "down";

/** A line of tiles and arrows drawn in code; it explains a rule without any image file. */
export function Diagram({
  parts,
  caption,
}: {
  readonly parts: readonly DiagramPart[];
  readonly caption: string;
}) {
  return (
    <div class="df-diagram" role="img" aria-label={caption}>
      {parts.map((part, index) =>
        typeof part === "number" ? (
          <div
            key={index}
            class="df-chip"
            style={{ "--bg": `var(--df-t${part})`, "--fg": `var(--df-l${part})` }}
            title={tierName(part)}
          >
            <TileFace tier={part} />
          </div>
        ) : (
          <span key={index} class="df-diagram-sign" aria-hidden="true">
            {part === "->" ? "→" : part === "down" ? "↓" : "+"}
          </span>
        ),
      )}
    </div>
  );
}
