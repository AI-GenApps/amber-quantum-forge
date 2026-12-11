export const boardCss = `
.ch-board-frame { --ch-frame-pad: 5px; position: relative; width: var(--ch-board-size, min(100%, 560px)); max-width: 100%; aspect-ratio: 1 / 1; margin: 0 auto; padding: var(--ch-frame-pad); border-radius: 14px; background: var(--ch-frame-a, var(--ch-gold)); box-shadow: 0 12px 30px rgba(var(--ch-shadow-rgb, 6, 5, 24), var(--ch-shadow-board, 0.55)); }
.ch-board-frame[data-lattice="true"] { background: repeating-linear-gradient(45deg, var(--ch-frame-a) 0 6px, var(--ch-frame-b) 6px 12px); }
.ch-board-wrap { margin: 0 auto; touch-action: none; user-select: none; -webkit-user-select: none; }
.ch-board-frame > .ch-board-wrap { width: 100%; height: 100%; border: 2px solid var(--ch-frame-edge, var(--ch-indigo)); border-radius: 3px; overflow: hidden; }
.ch-board { display: block; width: 100%; height: 100%; touch-action: none; }
.ch-board [role="gridcell"] { outline: none; }
.ch-square { shape-rendering: crispEdges; }
.ch-coord { font-family: var(--wg-font-body); font-weight: 700; pointer-events: none; }
.ch-piece { pointer-events: none; }
.ch-drag { pointer-events: none; }
.ch-banner { display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); min-height: var(--ch-hit); padding: 4px 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); }
.ch-banner[data-banner="check"] { border-color: var(--wg-color-danger); }
.ch-banner-text { flex: 1; font-weight: 600; letter-spacing: calc(0.06em * var(--ch-track, 1)); font-size: 0.95rem; }
.ch-captured { display: flex; align-items: center; flex-wrap: nowrap; gap: 0; min-height: 22px; padding: 0 4px; border-radius: 999px; }
.ch-captured[data-count="0"] { visibility: hidden; }
.ch-captured:not([data-count="0"]) { background: rgba(var(--ch-ground-rgb, 23, 21, 58), 0.72); padding: 0 8px 0 4px; }
.ch-captured svg { margin-right: -5px; }
.ch-lead { margin-left: 10px; font-size: 0.8rem; font-weight: 600; color: var(--wg-color-text); }
.ch-moves { list-style: none; margin: 0; padding: 4px 10px; height: 3.6rem; overflow-y: auto; display: flex; flex-direction: column; gap: 1px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); }
.ch-moves-empty { text-align: center; padding: 8px; font-size: 0.85rem; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); height: 3.6rem; display: flex; align-items: center; justify-content: center; }
.ch-move-row { display: grid; grid-template-columns: 2.4rem 1fr 1fr; gap: 4px; align-items: center; font-variant-numeric: tabular-nums; }
.ch-move-number { color: var(--wg-color-text-muted); font-size: 0.85rem; font-family: var(--ch-font-mono); }
.ch-move { font-size: 0.9rem; font-family: var(--ch-font-mono); font-weight: 600; }
.ch-move--button { background: transparent; border: 0; color: var(--wg-color-text); font: inherit; font-family: var(--ch-font-mono); text-align: left; cursor: pointer; border-radius: var(--wg-radius-sm); padding: 0 6px; }
.ch-move[aria-current="true"] { background: var(--wg-color-accent); color: var(--wg-color-accent-text); border-radius: var(--wg-radius-sm); padding: 0 6px; }
.ch-tools { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
.ch-tool { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 52px; padding: 4px 2px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-size: 0.72rem; font-weight: 600; line-height: 1.15; text-align: center; cursor: pointer; }
.ch-tool span { max-width: 100%; overflow-wrap: anywhere; }
.ch-tool:disabled { opacity: 0.45; cursor: not-allowed; }
.ch-tool:active:not(:disabled) { transform: scale(0.97); }
.ch-confirm-bar { display: flex; gap: var(--wg-space); justify-content: center; }
.ch-solved { display: flex; flex-direction: column; align-items: center; gap: var(--wg-space); padding: var(--wg-space); border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-success); }
.ch-promo { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--wg-space); }
.ch-promo-btn { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 2px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.ch-promo-btn svg { background: var(--ch-jade); border-radius: 8px; }
.ch-rating-line { font-weight: 700; margin: 0 0 var(--wg-space); }
.ch-unlock-line { font-weight: 600; }
`;
