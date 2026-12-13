export const boardCss = `
.df-well { grid-area: board; min-height: 340px; display: grid; place-items: center; container-type: size; padding: 4px 0; }
.df-board { position: relative; width: min(100cqw, calc(100cqh * 5 / 7)); aspect-ratio: 5 / 7; container-type: inline-size; background: var(--df-board); border-radius: 18px; border: 2px solid var(--wg-color-border); box-shadow: 0 14px 40px rgba(6, 2, 16, 0.55); transition: box-shadow 200ms; }
.df-well[data-danger="true"] .df-board { border-color: var(--wg-color-danger); box-shadow: 0 0 0 2px var(--wg-color-danger), 0 0 28px rgba(255, 122, 122, 0.4); }
.df-cells { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(5, 1fr); grid-template-rows: repeat(7, 1fr); }
.df-cells i { margin: 3.2%; border-radius: 24%; background: var(--df-cell); transition: background 120ms; }
.df-cells i[data-lit="true"] { background: var(--wg-color-surface-raised); }
.df-tiles { position: absolute; inset: 0; margin: 0; padding: 0; list-style: none; }
.df-tile, .df-ghost, .df-fx-cell { position: absolute; left: 0; bottom: 0; width: 20%; height: calc(100% / 7); transform: translate(calc(var(--c) * 100%), calc(var(--r) * -100%)); }
.df-tile { transition: transform calc(var(--df-move) * 1.2) cubic-bezier(0.4, 0, 0.9, 0.7); will-change: transform; z-index: 2; }
.df-tile[data-mode="join"] { z-index: 1; transition-timing-function: cubic-bezier(0.3, 0.7, 0.3, 1); }
.df-tile[data-mode="pop"] { z-index: 3; }
.df-tile[data-mode="overflow"] { z-index: 4; }
.df-tile-body { position: absolute; inset: 5%; display: grid; place-items: center; border-radius: 24%; background: var(--bg); color: var(--fg); border: 2px solid var(--df-edge); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, 0.16), 0 3px 8px rgba(0, 0, 0, 0.35); container-type: inline-size; overflow: hidden; }
.df-tile-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.df-tile-glyph { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--fg); stroke-opacity: 0.4; stroke-width: 2.5; stroke-linejoin: round; }
.df-tile-num { position: relative; font-family: var(--wg-font-display); font-weight: 800; font-size: 40cqw; line-height: 1; color: var(--fg); }
.df-tile[data-mode="enter"] .df-tile-body { animation: df-drop calc(110ms + var(--fall) * 14ms) cubic-bezier(0.4, 0, 0.9, 0.7) both; }
.df-tile[data-mode="pop"] .df-tile-body { animation: df-pop 240ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.df-tile[data-mode="overflow"] .df-tile-body { animation: df-over 420ms ease-in-out both; border-color: var(--wg-color-danger); }
.df-tile[data-mode="join"] .df-tile-body { filter: brightness(1.2); }
.df-ghost { pointer-events: none; z-index: 1; }
.df-ghost::after { content: ""; position: absolute; inset: 5%; border-radius: 24%; border: 2px dashed var(--bg); background: color-mix(in srgb, var(--bg) 28%, transparent); }
.df-columns { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(5, 1fr); z-index: 6; }
.df-column { min-height: 100%; min-width: 0; padding: 0; background: transparent; border: 0; border-radius: 14px; cursor: pointer; touch-action: manipulation; }
.df-column:disabled { cursor: default; }
.df-column:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: -3px; }
.df-fx { position: absolute; inset: 0; pointer-events: none; z-index: 5; }
.df-fx-cell { display: grid; place-items: center; }
.df-points { position: relative; padding: 1px 7px; border-radius: 999px; background: rgba(21, 10, 40, 0.88); color: #fff; font-family: var(--wg-font-display); font-weight: 800; font-size: 4.4cqw; white-space: nowrap; animation: df-rise 950ms ease-out both; }
.df-points--over { background: var(--wg-color-danger); color: #1a0b33; }
.df-burst { position: absolute; inset: 0; }
.df-burst-ring { position: absolute; inset: 8%; border-radius: 50%; border: 3px solid var(--bg); animation: df-ring 480ms ease-out both; }
.df-burst i { position: absolute; left: 46%; top: 46%; width: 8%; height: 8%; border-radius: 50%; background: var(--bg); box-shadow: 0 0 6px var(--bg); transform: rotate(var(--a)) translateX(0); animation: df-spark 520ms ease-out both; }
.df-banner { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); padding: 0.15em 0.7em; border-radius: 999px; background: rgba(21, 10, 40, 0.9); border: 2px solid var(--df-ember); color: #fff; font-family: var(--wg-font-display); font-weight: 800; font-size: 9cqw; letter-spacing: 0.1em; text-transform: uppercase; white-space: nowrap; animation: df-banner 1050ms ease-out both; }
.df-banner--milestone { border-color: var(--wg-color-accent); top: 24%; font-size: 7cqw; }
.df-banner--win { background: transparent; border: 0; padding: 0; width: 100%; height: 100%; top: 50%; border-radius: 18px; }
.df-banner--win i { position: absolute; inset: 0; border-radius: 18px; border: 4px solid var(--df-ember); animation: df-ring 900ms ease-out both; }
.df-banner--win i:nth-child(2) { animation-delay: 160ms; border-color: var(--wg-color-accent); }
.df-banner--win i:nth-child(3) { animation-delay: 320ms; border-color: #fff; }
.df-chip { position: relative; flex: none; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 24%; background: var(--bg); color: var(--fg); border: 2px solid var(--df-edge); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.16); container-type: inline-size; overflow: hidden; }
.df-chip--next { width: 52px; height: 52px; }
@keyframes df-drop { from { transform: translateY(calc(var(--fall) * -112%)); } }
@keyframes df-pop { 0% { transform: scale(0.72); } 55% { transform: scale(1.16); filter: brightness(1.35); } 100% { transform: scale(1); } }
@keyframes df-over { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-8%); } 40% { transform: translateX(8%); } 60% { transform: translateX(-6%); } 80% { transform: translateX(4%); } }
@keyframes df-rise { 0% { transform: translateY(30%) scale(0.7); opacity: 0; } 20% { opacity: 1; transform: translateY(0) scale(1.05); } 100% { transform: translateY(-120%); opacity: 0; } }
@keyframes df-ring { 0% { transform: scale(0.4); opacity: 0.9; } 100% { transform: scale(1.7); opacity: 0; } }
@keyframes df-spark { 0% { opacity: 1; } 100% { opacity: 0; transform: rotate(var(--a)) translateX(520%) scale(0.2); } }
@keyframes df-banner { 0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; } 18% { transform: translate(-50%, -50%) scale(1.08); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(-50%, -80%) scale(1); opacity: 0; } }
:root[data-reduced-motion="true"] .df-tile, :root[data-reduced-motion="true"] .df-tile-body, :root[data-reduced-motion="true"] .df-board, :root[data-reduced-motion="true"] .df-cells i { transition: none; animation: none; }
:root[data-reduced-motion="true"] .df-points, :root[data-reduced-motion="true"] .df-banner, :root[data-reduced-motion="true"] .df-banner--win i, :root[data-reduced-motion="true"] .df-spinner { animation: none; }
:root[data-reduced-motion="true"] .df-points { transform: translateY(-60%); }
:root[data-reduced-motion="true"] .df-banner { transform: translate(-50%, -50%); }
@media (prefers-reduced-motion: reduce) { .df-tile, .df-tile-body, .df-board, .df-cells i, .df-points, .df-banner, .df-banner--win i, .df-spinner, .df-hero-tile { transition: none; animation: none; } }
`;
