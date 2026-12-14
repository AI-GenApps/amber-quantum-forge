export const chainCss = `
.df-chain { display: flex; align-items: center; justify-self: center; justify-content: center; gap: 5px; width: 100%; max-width: 154px; height: 54px; margin-top: 15px; border-radius: 14px; color: var(--wg-color-text-muted); background: var(--df-board); border: 1px solid var(--wg-color-border); pointer-events: none; }
.df-ember { flex: none; width: 36px; height: 36px; }
.df-chain[data-active="false"] .df-ember { opacity: .76; }
.df-chain span { display: block; font-size: 10px; text-transform: uppercase; font-weight: 800; letter-spacing: .05em; }
.df-chain strong { color: var(--wg-color-text); display: block; font-size: 23px; line-height: 1.1; font-variant-numeric: tabular-nums; }
.df-chain[data-active="true"] { border-color: var(--df-ember); color: #ffe1aa; background: linear-gradient(120deg, #622739, #331838); }
.df-chain[data-record="true"] { background: linear-gradient(120deg, #7a302d, #421636); border: 2px solid #ffcf78; box-shadow: inset 0 1px 5px #ffae4744, 0 0 20px #ff944641; }
.df-chain[data-record="true"] .df-ember { width: 44px; height: 44px; filter: drop-shadow(0 1px 4px #f7604070); }
.df-chain[data-active="true"] strong { color: #ffdf87; }
.df-hud-cell[data-highlight="true"] { border-color: var(--df-ember); }
.df-result-chain { display: flex; gap: 5px; align-items: center; }
.df-result-chain .df-ember { height: 29px; width: 29px; }
.df-column[data-overflow="true"] { position: relative; }
.df-column[data-overflow="true"]::before { content: "!"; position: absolute; top: 0; left: 50%; transform: translate(-50%, -40%); font-size: 14px; font-weight: 900; width: 20px; line-height: 20px; color: #241234; background: var(--wg-color-danger); border-radius: 50%; }
.df-arc { position: absolute; inset: 0; width: 100%; stroke-dasharray: 1; animation: df-arc 310ms ease-out both; }
.df-flare { position: absolute; inset: 0; width: 100%; height: 100%; animation: df-flare 380ms ease-out both; }
@keyframes df-flare { from { transform: scale(.85); opacity: 0; } 20% { opacity: 1; } to { transform: scale(1.7); opacity: 0; } }
@keyframes df-arc { from { stroke-dashoffset: 1; } 55% { stroke-dashoffset: 0; opacity: 1; } to { stroke-dashoffset: -.5; opacity: 0; } }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-reduced-motion="true"]) .df-chain[data-active="true"] .df-ember { animation: df-ignite 340ms ease-out; }
  @keyframes df-ignite { from { transform: scale(.7) rotate(-8deg); } 55% { transform: scale(1.12) rotate(4deg); } to { transform: none; } }
}
:root[data-reduced-motion="true"] :is(.df-flare, .df-arc, .df-burst-ring, .df-points:not(.df-points--over)) { display: none; }
@media (max-width: 480px) {
  .df-side { column-gap: 8px; }
  .df-hint { line-height: 18px; min-height: 36px; }
  .df-queue { gap: 10px; }
  .df-undo { margin-top: 15px; padding: 0 9px; }
}
@media (max-width: 369px) {
  .df-side { column-gap: 6px; }
  .df-queue { gap: 6px; }
  .df-queue-row { gap: 3px; }
  .df-queue-row .df-chip { width: 29px; height: 29px; }
  .df-queue .df-chip--next { width: 42px; height: 42px; }
  .df-undo { padding: 0 6px; }
  .df-chain { gap: 2px; height: 44px; }
  .df-chain .df-ember, .df-chain[data-record="true"] .df-ember { width: 28px; height: 28px; }
  .df-chain span { font-size: 9px; letter-spacing: 0; }
  .df-chain strong { font-size: 19px; }
}
@media (max-height: 650px) and (orientation: portrait) {
  .df-game { gap: 4px; min-height: 100%; }
  .df-game .df-well { min-height: 320px; }
  .df-hud-cell { padding: 3px 6px; }
}
@media (orientation: landscape) and (min-width: 700px), (min-width: 900px) {
  .df-side { grid-template-columns: minmax(0, 1fr) auto; }
  .df-undo, .df-hint { grid-column: 1 / -1; }
  .df-chain { min-width: 140px; height: 64px; }
}
@media (orientation: landscape) and (min-width: 700px) and (max-width: 880px) {
  .df-queue { gap: 6px; }
  .df-queue .df-chip--next { width: 46px; height: 46px; }
  .df-queue-row .df-chip { width: 32px; height: 32px; }
  .df-chain { min-width: 110px; height: 50px; }
}
`;
