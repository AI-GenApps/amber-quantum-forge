import type { FxItem } from "./player";
import { tierName } from "./tiers";

const SPARKS = 8;

function Burst({ tier }: { readonly tier: number }) {
  return (
    <span class="df-burst" style={{ "--bg": `var(--df-t${tier})` }}>
      <span class="df-burst-ring" />
      {Array.from({ length: SPARKS }, (_, i) => (
        <i key={i} style={{ "--a": `${(360 / SPARKS) * i}deg` }} />
      ))}
    </span>
  );
}

/** Original celebration effects: ember rings, rising points, chain and milestone banners. */
export function FxLayer({ items }: { readonly items: readonly FxItem[] }) {
  return (
    <div class="df-fx" aria-hidden="true">
      {items.map(({ key, fx }) => {
        const placed =
          fx.col !== null && fx.row !== null
            ? { "--c": fx.col, "--r": fx.row, "--bg": `var(--df-t${Math.max(1, fx.tier)})` }
            : undefined;
        switch (fx.kind) {
          case "burst":
            return (
              <span key={key} class="df-fx-cell" style={placed}>
                <Burst tier={fx.tier} />
              </span>
            );
          case "points":
            return (
              <span key={key} class="df-fx-cell" style={placed}>
                <span class="df-points">{fx.text}</span>
              </span>
            );
          case "over":
            return (
              <span key={key} class="df-fx-cell" style={placed}>
                <span class="df-points df-points--over">{fx.text}</span>
              </span>
            );
          case "chain":
            return (
              <span key={key} class="df-banner df-banner--chain">
                {fx.text}
              </span>
            );
          case "milestone":
            return (
              <span key={key} class="df-banner df-banner--milestone">
                {tierName(fx.tier)}
              </span>
            );
          case "win":
            return (
              <span key={key} class="df-banner df-banner--win">
                <i />
                <i />
                <i />
              </span>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
