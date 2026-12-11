/**
 * Game screen layout. Phones stack the player panels around the board; from 900 px wide the board
 * takes the left column (sized to the viewport height) and the players, moves and tools the right.
 */
export const gameCss = `
.ch-game { --ch-screen-max: 680px; --ch-panel-h: 60px; --ch-chrome: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px) + 408px); gap: 0; }
.ch-game-grid { flex: 1 0 auto; display: grid; grid-template-rows: auto auto auto auto auto minmax(3.6rem, 1fr) auto; grid-template-columns: minmax(0, 1fr); grid-template-areas: "bar" "top" "board" "bottom" "status" "moves" "tools"; gap: 10px; align-content: start; margin: 0 auto; width: 100%; }
.ch-game-bar { grid-area: bar; display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); min-height: var(--ch-hit); }
.ch-game-title { margin: 0; flex: 1; min-width: 0; text-align: center; font-family: var(--wg-font-display); font-weight: 600; font-style: var(--ch-head-style, normal); font-size: calc(0.8rem * var(--ch-head-scale, 1)); letter-spacing: calc(0.16em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); color: var(--wg-color-accent); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ch-game .ch-board-frame { grid-area: board; --ch-board-size: min(100%, max(300px, calc(100dvh - var(--ch-chrome)))); }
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
.ch-note-row { margin: 0; }
.ch-game-banner { min-height: 36px; padding: 2px 12px; }
.ch-pass-note { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); font-size: 0.8rem; color: var(--wg-color-text-muted); }
@media (max-height: 700px) { .ch-game { --ch-panel-h: 52px; --ch-chrome: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px) + 372px); } .ch-panel .ch-avatar { width: 34px; height: 34px; } }
@media (min-width: 900px) {
  .ch-game { --ch-screen-max: 1180px; --ch-board-size: clamp(360px, min(calc(100dvh - 120px), calc(100vw - 440px)), 780px); justify-content: center; padding-inline: 24px; }
  .ch-game-grid { width: auto; grid-template-columns: var(--ch-board-size) minmax(340px, 410px); grid-template-rows: auto auto auto minmax(0, 1fr) auto auto; grid-template-areas: "bar bar" "board top" "board status" "board moves" "board bottom" "board tools"; height: calc(var(--ch-board-size) + var(--ch-hit) + 12px); column-gap: 28px; row-gap: 12px; justify-content: center; margin-block: auto; }
  .ch-game .ch-board-frame { --ch-frame-pad: 10px; --ch-board-size: 100%; align-self: start; }
  .ch-game .ch-moves, .ch-game .ch-moves-empty { height: auto; min-height: 0; overflow-y: auto; }
  .ch-panel { --ch-panel-h: 72px; }
  .ch-panel .ch-avatar { width: 48px; height: 48px; }
  .ch-clock { font-size: 1.8rem; }
  .ch-tool { min-height: 60px; font-size: 0.78rem; }
}
@media (min-width: 600px) and (max-width: 899px) { .ch-game { --ch-panel-h: 68px; --ch-chrome: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px) + 440px); } .ch-game .ch-board-frame { --ch-frame-pad: 8px; } }
`;
