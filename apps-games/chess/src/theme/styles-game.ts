import { evalBarCss } from "./styles-evalbar";
import { passplayCss } from "./styles-passplay";
import { seatingCss } from "./styles-seating";

/**
 * Game screen layout. Phones stack the player panels around the board; from 900 px wide in landscape the board
 * takes the left column (sized to the viewport height) and the players, moves and tools the right.
 */
export const gameCss = `
.ch-game { --ch-screen-max: 680px; --ch-panel-h: 60px; --ch-chrome: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px) + 408px); gap: 0; }
.ch-game-grid { flex: 1 0 auto; display: grid; grid-template-rows: auto auto auto auto auto minmax(3.6rem, 1fr) auto; grid-template-columns: minmax(0, 1fr); grid-template-areas: "bar" "top" "board" "bottom" "status" "moves" "tools"; gap: 10px; align-content: start; margin: 0 auto; width: 100%; }
.ch-game-bar { grid-area: bar; display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); min-height: var(--ch-hit); }
.ch-game-title { margin: 0; flex: 1; min-width: 0; text-align: center; font-family: var(--wg-font-display); font-weight: 600; font-style: var(--ch-head-style, normal); font-size: calc(0.8rem * var(--ch-head-scale, 1)); letter-spacing: calc(0.16em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); color: var(--wg-color-accent); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ch-game .ch-board-frame { grid-area: board; --ch-board-size: min(100%, max(300px, calc(100dvh - var(--ch-chrome) - var(--ch-seat-extra, 0px)))); }
.ch-panel-top { grid-area: top; }
.ch-panel-bottom { grid-area: bottom; }
.ch-game-status { grid-area: status; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ch-game .ch-moves, .ch-game .ch-moves-empty { grid-area: moves; }
.ch-game .ch-tools { grid-area: tools; }
.ch-panel { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; min-height: var(--ch-panel-h); padding: 8px 12px; border-radius: 16px; background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); color: var(--wg-color-text); }
.ch-panel[data-active="true"] { background: var(--wg-color-accent); border-color: var(--wg-color-accent); color: var(--wg-color-accent-text); }
.ch-panel-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ch-panel-name { font-weight: 700; font-size: 0.95rem; letter-spacing: calc(0.06em * var(--ch-track, 1)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ch-panel-meta { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 0.75rem; color: var(--wg-color-text-muted); }
.ch-panel[data-active="true"] .ch-panel-meta { color: var(--wg-color-accent-text); font-weight: 600; }
.ch-panel-sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.ch-clock { font-family: var(--ch-font-mono); font-weight: 700; font-size: 1.5rem; letter-spacing: 0; line-height: 1; min-width: 0; }
.ch-clock:empty { display: none; }
.ch-panel .ch-avatar { width: 42px; height: 42px; }
.ch-game .ch-panel { gap: 10px; padding: 6px 12px; border-radius: 14px; box-shadow: 0 6px 18px rgba(var(--ch-shadow-rgb), 0.12); transition: border-color var(--wg-duration-fast), background var(--wg-duration-fast), box-shadow var(--wg-duration-fast); }
.ch-game .ch-panel[data-active="true"] { background: var(--wg-color-surface-raised); border-color: var(--wg-color-accent); color: var(--wg-color-text); box-shadow: inset 3px 0 var(--wg-color-accent), 0 0 0 1px rgba(var(--ch-accent-rgb), 0.14); }
.ch-game .ch-panel-text { gap: 3px; }
.ch-game .ch-panel[data-active="true"] .ch-panel-name { color: var(--wg-color-accent); }
.ch-game .ch-panel-meta { gap: 6px; font-size: 0.72rem; }
.ch-game .ch-panel[data-active="true"] .ch-panel-meta { color: var(--wg-color-text); font-weight: 600; }
.ch-game .ch-panel-sub { flex: 1 1 auto; }
.ch-game .ch-panel-sub[data-current-turn="true"] { color: var(--wg-color-accent); font-weight: 700; }
.ch-game .ch-panel-sub[data-current-turn="true"]::before { content: ""; display: inline-block; width: 0.5em; height: 0.5em; margin-inline-end: 0.45em; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px rgba(var(--ch-accent-rgb), 0.16); vertical-align: 0.05em; }
.ch-game .ch-clock { font-size: 1.42rem; font-variant-numeric: tabular-nums; min-width: 5.2ch; text-align: right; }
.ch-game .ch-panel[data-active="true"] .ch-clock[data-low="true"] { color: var(--wg-color-danger); }
.ch-game .ch-captured { flex: 0 0 auto; min-height: 18px; padding: 0; gap: 0; visibility: visible; }
.ch-game .ch-captured[data-count="0"] { visibility: visible; }
.ch-game .ch-captured:not([data-count="0"]) { padding: 0; background: transparent; }
.ch-game .ch-captured-piece { position: relative; display: inline-flex; flex: 0 0 16px; align-items: center; justify-content: center; width: 16px; height: 18px; }
.ch-game .ch-captured-piece svg { width: 14px; height: 14px; }
.ch-game .ch-captured-count { position: absolute; inset-block-start: -2px; inset-inline-end: -2px; min-width: 9px; padding: 0 2px; border-radius: 999px; background: var(--wg-color-surface); color: var(--wg-color-text); font-family: var(--ch-font-mono); font-size: 0.5rem; font-weight: 700; line-height: 1.2; text-align: center; }
.ch-game .ch-lead { margin-inline-start: 4px; padding-inline-start: 5px; border-inline-start: 1px solid var(--wg-color-border); color: inherit; font-family: var(--ch-font-mono); font-size: 0.68rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.ch-game .ch-moves--offline { border-inline-start: 3px solid var(--wg-color-accent); padding-inline-start: 9px; scrollbar-color: var(--wg-color-border) transparent; }
.ch-game .ch-moves--offline .ch-move-row { min-height: 22px; padding-block: 1px; border-bottom: 1px solid rgba(var(--ch-accent-rgb), 0.1); }
.ch-game .ch-moves--offline .ch-move-row:last-child { border-bottom: 0; }
.ch-game .ch-moves--offline .ch-move-number { letter-spacing: 0.04em; }
.ch-game .ch-moves--offline .ch-move[aria-current="true"] { padding: 1px 6px; box-shadow: 0 2px 8px rgba(var(--ch-accent-rgb), 0.18); }
.ch-game .ch-moves-empty--offline { justify-content: flex-start; gap: 10px; padding: 8px 12px; text-align: left; border-color: rgba(var(--ch-accent-rgb), 0.35); }
.ch-game .ch-moves-empty-mark { display: grid; place-items: center; flex: 0 0 30px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-accent); font-family: var(--ch-font-mono); font-size: 0.72rem; font-weight: 700; }
.ch-game .ch-moves-empty-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; line-height: 1.15; }
.ch-game .ch-moves-empty-title { color: var(--wg-color-text); font-family: var(--wg-font-display); font-size: 0.8rem; font-weight: 700; }
.ch-game .ch-moves-empty-hint { color: var(--wg-color-text-muted); font-size: 0.7rem; }
.ch-game .ch-tools { gap: 6px; }
.ch-game .ch-tool { min-width: 44px; min-height: 52px; padding: 5px 2px; border-radius: 12px; box-shadow: 0 5px 14px rgba(var(--ch-shadow-rgb), 0.12); touch-action: manipulation; transition: border-color var(--wg-duration-fast), background var(--wg-duration-fast), transform var(--wg-duration-fast); }
.ch-game .ch-tool svg { width: 18px; height: 18px; }
.ch-game .ch-tool:hover:not(:disabled) { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); }
.ch-game .ch-tool:focus-visible { outline: var(--ch-outline) solid var(--wg-color-focus); outline-offset: 2px; }
.ch-game .ch-tool:active:not(:disabled) { transform: translateY(1px); }
.ch-note-row { margin: 0; }
.ch-game-banner { min-height: 36px; padding: 2px 12px; }
.ch-pass-note { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); font-size: 0.8rem; color: var(--wg-color-text-muted); }
@media (max-height: 700px) { .ch-game { --ch-panel-h: 52px; --ch-chrome: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px) + 372px); } .ch-panel .ch-avatar { width: 34px; height: 34px; } }
@media (min-width: 900px) and (min-aspect-ratio: 1/1) {
  .ch-game { --ch-screen-max: 1180px; --ch-board-size: clamp(360px, min(calc(100dvh - 120px), calc(100vw - 440px)), 780px); justify-content: center; padding-inline: 24px; }
  .ch-game-grid { width: auto; grid-template-columns: var(--ch-board-size) minmax(340px, 410px); grid-template-rows: auto auto auto minmax(0, 1fr) auto auto; grid-template-areas: "bar bar" "board top" "board status" "board moves" "board bottom" "board tools"; height: calc(var(--ch-board-size) + var(--ch-hit) + 12px); column-gap: 28px; row-gap: 12px; justify-content: center; margin-block: auto; }
  .ch-game .ch-board-frame { --ch-frame-pad: 10px; --ch-board-size: 100%; align-self: start; }
  .ch-game .ch-moves, .ch-game .ch-moves-empty { height: auto; min-height: 0; overflow-y: auto; }
  .ch-panel { --ch-panel-h: 72px; }
  .ch-panel .ch-avatar { width: 48px; height: 48px; }
  .ch-clock { font-size: 1.8rem; }
  .ch-tool { min-height: 60px; font-size: 0.78rem; }
}
@media (min-width: 600px) and (max-width: 899px), (min-width: 900px) and (max-aspect-ratio: 1/1) { .ch-game { --ch-panel-h: 68px; --ch-chrome: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px) + 440px); } .ch-game .ch-board-frame { --ch-frame-pad: 8px; } }
${evalBarCss}${passplayCss}${seatingCss}`;
