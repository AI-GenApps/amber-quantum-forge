/** The game screen: bar, status, board and the tiles on it. */
export const boardCss = `
.hh-game { --hh-chrome: 176px; --hh-slot: #4a2f14; position: relative; isolation: isolate; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto minmax(0, 1fr) auto; grid-template-areas: "bar" "hud" "stage" "pad"; gap: 8px; align-content: start; }
.hh-game--pad { --hh-chrome: 262px; }
.hh-backdrop { position: absolute; inset: 0; z-index: -1; opacity: 0.6; overflow: hidden; pointer-events: none; }
.hh-backdrop .hh-art-svg { width: 100%; height: 100%; }
.hh-gamebar { grid-area: bar; display: flex; align-items: center; gap: 8px; width: 100%; max-width: 560px; margin-inline: auto; }
.hh-mode { flex: 1; margin: 0; font-family: var(--wg-font-display); font-size: 17px; line-height: 1.2; overflow-wrap: anywhere; }
.hh-undo { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 12px; font-size: 15px; white-space: nowrap; }
.hh-undo svg { flex: none; }
.hh-hud { grid-area: hud; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; width: 100%; max-width: 560px; margin-inline: auto; }
.hh-stat { display: flex; flex-direction: column; gap: 2px; padding: 6px 8px; border-radius: var(--wg-radius-sm); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); min-width: 0; }
.hh-stat-label { font-size: 12px; color: var(--wg-color-text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
.hh-stat-value { font-family: var(--wg-font-display); font-weight: 800; font-size: 16px; line-height: 1.15; overflow-wrap: anywhere; }
.hh-stage { grid-area: stage; display: flex; align-items: center; justify-content: center; min-height: 0; }
.hh-board-wrap { width: min(100%, 560px, calc((100vh - var(--hh-chrome)) * 0.9238)); width: min(100%, 560px, calc((100dvh - var(--hh-chrome)) * 0.9238)); min-width: 200px; }
.hh-board { position: relative; width: 100%; touch-action: none; user-select: none; -webkit-user-select: none; border-radius: var(--wg-radius-md); outline-offset: 4px; }
.hh-slots { position: absolute; inset: 0; width: 100%; height: 100%; }
.hh-slot { fill: var(--hh-slot); }
[data-contrast="high"] .hh-slot { fill: #1c1c1c; stroke: #ffffff; stroke-width: 0.03; }
.hh-tile { position: absolute; z-index: 2; pointer-events: none; will-change: transform, opacity; }
.hh-ghost { z-index: 1; }
.hh-tile-svg { display: block; width: 100%; height: 100%; overflow: visible; }
.hh-burst { position: absolute; z-index: 3; pointer-events: none; }
.hh-spark { position: absolute; left: 39%; top: 39%; width: 22%; height: 22%; }
.hh-spark svg { display: block; width: 100%; height: 100%; }
.hh-pad { grid-area: pad; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; width: 100%; max-width: 360px; margin-inline: auto; }
.hh-dir { position: relative; min-height: 48px; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
.hh-dir-key { position: absolute; top: 2px; right: 6px; font-size: 11px; font-weight: 700; color: var(--wg-color-text-muted); }
@media (orientation: landscape) and (max-height: 600px) {
  .hh-game { --hh-chrome: 32px; grid-template-columns: minmax(0, 1fr) minmax(220px, 300px); grid-template-rows: auto auto minmax(0, 1fr); grid-template-areas: "stage bar" "stage hud" "stage pad"; align-content: stretch; column-gap: 16px; }
  .hh-game--pad { --hh-chrome: 32px; }
  .hh-hud { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .hh-gamebar, .hh-hud, .hh-pad { max-width: none; }
}
@media (min-width: 1024px) and (min-height: 601px) {
  .hh-game { --hh-chrome: 64px; max-width: 1180px; margin-inline: auto; grid-template-columns: minmax(0, 1fr) 340px; grid-template-rows: auto auto minmax(0, 1fr); grid-template-areas: "stage bar" "stage hud" "stage pad"; align-content: stretch; column-gap: 32px; padding-block: 16px; }
  .hh-game--pad { --hh-chrome: 64px; }
  .hh-hud { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .hh-gamebar, .hh-hud, .hh-pad { max-width: none; }
  .hh-board-wrap { width: min(100%, 760px, calc((100dvh - var(--hh-chrome)) * 0.9238)); }
}
`;
