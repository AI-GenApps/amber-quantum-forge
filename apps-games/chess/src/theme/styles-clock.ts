/** Clocks, the time control picker and the pass and play options. */
export const clockCss = `
.ch-clock[data-low="true"] { color: var(--wg-color-danger); }
.ch-panel[data-active="true"] .ch-clock[data-low="true"] { color: var(--ch-clock-low, #7a1208); text-shadow: none; }
.ch-panel[data-active="true"] .ch-clock { text-shadow: none; }
.ch-panel[data-rotated="true"] { transform: rotate(180deg); }
.ch-board-paused { display: block; }
.ch-board-paused-card { box-sizing: border-box; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 16px; border-radius: 4px; background: var(--wg-color-surface); border: 2px solid var(--ch-frame-edge, var(--wg-color-border)); text-align: center; }
.ch-board-paused-card .ch-subtitle { margin: 0; }
.ch-time { display: flex; flex-direction: column; gap: 10px; }
.ch-time-groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ch-time-group { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ch-time-name { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; text-align: center; color: var(--wg-color-text-muted); }
.ch-time-extra { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ch-time-choice[data-time*="+"] { font-family: var(--ch-font-mono); font-size: 1.05rem; }
.ch-time-custom { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ch-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ch-field-label { font-size: 0.78rem; color: var(--wg-color-text-muted); }
.ch-field-input { box-sizing: border-box; width: 100%; min-height: var(--ch-hit); padding: 0 12px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font-family: var(--ch-font-mono); font-size: 1.1rem; }
.ch-field-input:focus-visible { outline: 2px solid var(--wg-color-accent); outline-offset: 2px; }
.ch-result .ch-flourish { display: flex; flex-direction: column; gap: 4px; margin-bottom: 14px; }
.ch-result .ch-flourish .ch-body { margin: 0; }
.ch-help { font-size: 0.8rem; margin: -2px 0 6px; }
`;
