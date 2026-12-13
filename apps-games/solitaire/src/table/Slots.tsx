// biome-ignore-all lint/a11y/useSemanticElements: the empty pile outline is a labelled group, not a form fieldset
import type { GameState } from "@web-games/solitaire-core";
import { pileLabel } from "../a11y/labels";
import { SUIT_SYMBOL_ID } from "../cards/glyphs";
import type { Metrics } from "./layout";

interface SlotProps {
  readonly state: GameState;
  readonly metrics: Metrics;
  readonly targets: ReadonlySet<string>;
  readonly cursor: string | null;
}

const slotIds = (_state: GameState, metrics: Metrics): string[] => Object.keys(metrics.slots);

/** Empty-pile outlines. Cards are drawn above them; the outline stays as the drop target. */
export function Slots({ state, metrics, targets, cursor }: SlotProps) {
  return (
    <>
      {slotIds(state, metrics).map((id) => {
        const rect = metrics.slots[id];
        if (!rect) return null;
        const isFoundation = id.startsWith("f");
        const suit = Number(id.slice(1));
        const cls = [
          "slot",
          isFoundation ? "slot--foundation" : "",
          id.startsWith("c") ? "slot--cell" : "",
          id === "stock" ? "slot--stock" : "",
          targets.has(id) ? "slot--target" : "",
          cursor === id ? "slot--cursor" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={id}
            class={cls}
            data-slot={id}
            data-drop={id}
            role="group"
            aria-label={pileLabel(state, id)}
            style={{
              width: `${rect.w}px`,
              height: `${rect.h}px`,
              transform: `translate(${rect.x}px, ${rect.y}px)`,
            }}
          >
            {isFoundation && state.options.variant !== "spider" ? (
              <svg viewBox="0 0 24 24" class={`slot-glyph sc-${suit}`} aria-hidden="true">
                <use href={`#${SUIT_SYMBOL_ID(suit)}`} width="24" height="24" />
              </svg>
            ) : null}
            {id === "stock" && state.stock.length === 0 && state.options.variant === "klondike" ? (
              <span class="slot-recycle" aria-hidden="true">
                &#8635;
              </span>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
