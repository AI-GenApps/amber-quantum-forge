export const boardCss = `
.ch-board-wrap { margin: 0 auto; touch-action: none; user-select: none; -webkit-user-select: none; }
.ch-board { display: block; width: 100%; height: 100%; touch-action: none; border-radius: 4px; box-shadow: var(--wg-shadow-raised); }
.ch-board [role="gridcell"] { outline: none; }
.ch-square { shape-rendering: crispEdges; }
.ch-coord { font-family: var(--wg-font-body); font-weight: 600; pointer-events: none; }
.ch-piece { pointer-events: none; }
.ch-drag { pointer-events: none; }
.ch-banner { display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); min-height: var(--ch-hit); padding: 4px 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.ch-banner[data-banner="check"] { border-color: var(--wg-color-danger); }
.ch-banner-text { flex: 1; font-family: var(--wg-font-display); font-weight: 600; }
.ch-captured { display: flex; align-items: center; flex-wrap: wrap; gap: 2px; min-height: 26px; padding: 0 4px; }
.ch-lead { margin-left: 6px; font-size: 0.85rem; color: var(--wg-color-text-muted); }
.ch-moves { list-style: none; margin: 0; padding: 4px 8px; max-height: 5.4rem; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.ch-moves-empty { text-align: center; padding: 4px; }
.ch-move-row { display: grid; grid-template-columns: 2.4rem 1fr 1fr; gap: 4px; align-items: center; }
.ch-move-number { color: var(--wg-color-text-muted); font-size: 0.9rem; }
.ch-move { font-size: 0.95rem; }
.ch-move--button { background: transparent; border: 0; color: var(--wg-color-text); font: inherit; text-align: left; cursor: pointer; border-radius: var(--wg-radius-sm); padding: 0 6px; }
.ch-move[aria-current="true"] { background: var(--wg-color-accent); color: var(--wg-color-accent-text); border-radius: var(--wg-radius-sm); padding: 0 6px; }
.ch-tools { display: flex; justify-content: space-between; gap: 4px; }
.ch-tool { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px 2px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font: inherit; font-size: 0.8rem; cursor: pointer; }
.ch-tool:disabled { opacity: 0.45; cursor: not-allowed; }
.ch-confirm-bar { display: flex; gap: var(--wg-space); justify-content: center; }
.ch-solved { display: flex; flex-direction: column; align-items: center; gap: var(--wg-space); padding: var(--wg-space); border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-success); }
.ch-promo { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--wg-space); }
.ch-promo-btn { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 2px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.ch-promo-btn svg { background: #8b5a3c; border-radius: 6px; }
.ch-rating-line { font-family: var(--wg-font-display); font-weight: 700; margin: 0 0 var(--wg-space); }
.ch-unlock-line { font-family: var(--wg-font-display); font-weight: 600; }
`;
