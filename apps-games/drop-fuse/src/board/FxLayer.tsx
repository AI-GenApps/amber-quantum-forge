import { Flare } from "../art/Ember";
import type { FxItem } from "./player";
import type { Fx } from "./timeline";

function Arc({ fx }: { readonly fx: Fx }) {
  if (!fx.from || fx.col === null || fx.row === null || fx.link < 3) return null;
  const x = fx.from.col + 0.5;
  const y = 6.5 - fx.from.row;
  const endX = fx.col + 0.5;
  const endY = 6.5 - fx.row;
  if (x === endX && y === endY) return null;
  const path = `M${x} ${y} Q${(x + endX) / 2 + 0.45} ${Math.min(y, endY) - 0.45} ${endX} ${endY}`;
  return (
    <svg aria-hidden="true" class="df-arc" viewBox="0 0 5 7">
      <path d={path} fill="none" stroke="#ffcf78" stroke-width=".035" pathLength="1" />
    </svg>
  );
}

export function FxLayer({ items }: { readonly items: readonly FxItem[] }) {
  const bursts = items.filter(({ fx }) => fx.kind === "burst").slice(-4);
  return (
    <div class="df-fx" aria-hidden="true">
      {bursts.map(({ key, fx }) => (
        <Arc key={key} fx={fx} />
      ))}
      {items.map(({ key, fx }) => {
        const placed =
          fx.col !== null && fx.row !== null
            ? { "--c": fx.col, "--r": fx.row, "--bg": `var(--df-t${Math.max(1, fx.tier)})` }
            : undefined;
        switch (fx.kind) {
          case "burst":
            return (
              <span key={key} class="df-fx-cell" style={placed}>
                <span class="df-burst-ring" />
                {fx.link >= 2 && bursts.some((burst) => burst.key === key) ? (
                  <Flare link={fx.link} />
                ) : null}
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
          case "win":
            return (
              <span key={key} class="df-banner--win">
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
