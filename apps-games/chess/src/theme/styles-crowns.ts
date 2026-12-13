/** Crowns on the result sheet and the bot picker (original art drawn in code). */
export const crownsCss = `
.ch-crowns { display: inline-flex; align-items: flex-end; justify-content: center; gap: 6px; }
.ch-crown { width: 40px; height: 40px; flex: none; overflow: visible; }
.ch-crowns[data-platinum="true"] .ch-crown { width: 64px; height: 44px; }
.ch-crowns[data-size="small"] { gap: 2px; }
.ch-crowns[data-size="small"] .ch-crown { width: 20px; height: 20px; }
.ch-crowns[data-size="small"][data-platinum="true"] .ch-crown { width: 32px; height: 22px; }
.ch-crown-body { stroke-width: 1.6; stroke-linejoin: round; }
.ch-crown[data-filled="true"] .ch-crown-body { fill: var(--wg-color-star-on, #f2b134); stroke: var(--ch-crown-edge, #6b4a08); }
.ch-crown[data-filled="false"] .ch-crown-body { fill: none; stroke: var(--wg-color-text-muted); stroke-dasharray: 3 2.4; }
.ch-crown[data-filled="true"] .ch-crown-gem { fill: var(--ch-crown-edge, #6b4a08); }
.ch-crown[data-filled="false"] .ch-crown-gem { fill: none; stroke: var(--wg-color-text-muted); stroke-width: 1.2; }
.ch-crown[data-tier="platinum"] .ch-crown-body { fill: var(--ch-platinum, #e9eef6); stroke: var(--ch-platinum-edge, #56657c); }
.ch-crown[data-tier="platinum"] .ch-crown-gem { fill: var(--ch-platinum-gem, #2f6fb0); stroke: var(--ch-platinum-edge, #56657c); stroke-width: 1; }
.ch-crown-spark { stroke: var(--wg-color-text); stroke-width: 1.4; stroke-linecap: round; fill: none; }
.ch-crowns-block { display: flex; flex-direction: column; align-items: center; gap: 4px; margin: 4px 0 14px; text-align: center; }
.ch-crowns-label { margin: 0; font-weight: 700; font-family: var(--wg-font-display); }
.ch-crowns-reason { margin: 0; font-size: 0.85rem; color: var(--wg-color-text-muted); }
.ch-crowns-best { display: flex; align-items: center; justify-content: center; gap: 8px; margin: -6px 0 14px; font-size: 0.85rem; color: var(--wg-color-text-muted); }
.ch-crowns-new { display: inline-block; padding: 2px 10px; border-radius: 999px; border: 1px solid var(--wg-color-accent); color: var(--wg-color-accent); font-size: 0.8rem; font-weight: 700; letter-spacing: 0.04em; }
.ch-persona-crown { display: inline-flex; margin-top: 2px; }
@media (prefers-reduced-motion: no-preference) {
  .ch-crowns-block[data-new="true"] .ch-crown[data-filled="true"] { animation: ch-crown-pop 420ms ease-out both; }
}
@keyframes ch-crown-pop { from { transform: scale(0.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
`;
