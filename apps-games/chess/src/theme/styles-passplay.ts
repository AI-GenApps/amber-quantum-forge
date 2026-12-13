/** Pass and Play setup: player names, separate clocks, Balance Game presets and the Chess960 preview. */
export const passplayCss = `
.ch-time-choices { display: flex; flex-direction: column; gap: 10px; }
.ch-start-modes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--wg-space); }
.ch-start-modes .ch-side { font-size: 0.9rem; text-align: center; overflow-wrap: anywhere; }
.ch-names { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ch-name-input { font-family: var(--wg-font-body); font-size: 1rem; }
.ch-time-split { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ch-time-player { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-width: 0; margin: 0; padding: 8px 10px 10px; border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); }
.ch-time-legend { padding: 0 6px; font-size: 0.78rem; font-weight: 700; color: var(--wg-color-accent); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ch-handicap, .ch-chess960 { display: flex; flex-direction: column; gap: 10px; }
.ch-preset-row { display: flex; flex-direction: column; gap: 6px; }
.ch-preset-heading { display: flex; justify-content: space-between; gap: 8px; margin: 0; font-size: 0.82rem; font-weight: 700; color: var(--wg-color-text); }
.ch-preset-count { flex: 0 0 auto; font-family: var(--ch-font-mono); font-weight: 600; color: var(--wg-color-text-muted); }
.ch-preset-chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.ch-chip-button { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: var(--ch-hit, 44px); padding: 4px 8px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font-family: inherit; font-size: 0.85rem; font-weight: 600; text-align: center; cursor: pointer; }
.ch-chip-button[aria-pressed="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); box-shadow: 0 0 0 2px var(--wg-color-accent); }
.ch-chip-button[aria-pressed="true"]::before { content: "\\2713"; font-weight: 800; color: var(--wg-color-accent); }
.ch-chip-button:focus-visible { outline: 2px solid var(--wg-color-focus); outline-offset: 2px; }
.ch-start-frame { --ch-board-size: min(100%, 300px); }
.ch-start-board [role="gridcell"] { outline: none; touch-action: manipulation; }
.ch-start-board[data-editable="true"] [role="gridcell"] { cursor: pointer; }
.ch-start-board [role="gridcell"]:focus-visible .ch-square { stroke: var(--wg-color-focus); stroke-width: 6; }
.ch-chess960-bar { display: flex; align-items: center; gap: 10px; }
.ch-chess960-id { font-family: var(--ch-font-mono); font-weight: 700; font-size: 1.05rem; color: var(--wg-color-accent); }
.ch-chess960-rank { flex: 1; min-width: 0; font-family: var(--ch-font-mono); letter-spacing: 0.18em; color: var(--wg-color-text-muted); }
@media (max-width: 380px) { .ch-names, .ch-time-split { grid-template-columns: minmax(0, 1fr); } }
`;
