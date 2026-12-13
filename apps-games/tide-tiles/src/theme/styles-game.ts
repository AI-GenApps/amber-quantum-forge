export const gameCss = `
.tt-game { max-width: min(100%, 1100px); gap: 10px; }
.tt-game-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 52px; }
.tt-game-title { margin: 0; flex: 1; text-align: center; font-size: 1.1rem; font-weight: 800; }
.tt-game-main { display: flex; flex-direction: column; justify-content: center; gap: 10px; flex: 1; }
.tt-game-panel { display: flex; flex-direction: column; gap: 10px; }
.tt-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.tt-stat { background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); padding: 6px 8px; text-align: center; min-width: 0; }
.tt-stat-label { display: block; font-size: 0.78rem; color: var(--wg-color-text-muted); text-transform: uppercase; letter-spacing: 0.08em; }
.tt-stat-value { display: block; font-size: 1.25rem; font-weight: 800; margin: 0; overflow-wrap: anywhere; }
.tt-tide { background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); padding: 8px 12px; }
.tt-tide-head { display: flex; justify-content: space-between; gap: 8px; font-size: 0.85rem; }
.tt-tide-label { font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: var(--wg-color-accent); }
.tt-tide-depth { color: var(--wg-color-text-muted); }
.tt-pips { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; margin: 6px 0; }
.tt-pip { height: 10px; border-radius: 5px; background: var(--wg-color-surface-raised); border: 1px solid var(--wg-color-border); }
.tt-pip--on { background: var(--wg-color-accent); border-color: var(--wg-color-accent); }
.tt-pip--max { background: var(--wg-color-danger); border-color: var(--wg-color-danger); }
.tt-tide-text { margin: 0; font-size: 0.9rem; }
.tt-game-stage { display: flex; justify-content: center; }
.tt-result { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; margin-bottom: 12px; }
.tt-result-glyph, .tt-find-glyph, .tt-swatch, .tt-hero-tile, .tt-medallion { display: grid; place-items: center; background: var(--tt-bg); border-radius: 14px; box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.5); }
.tt-result-glyph { width: 96px; height: 96px; }
.tt-result-glyph .tt-glyph, .tt-find-glyph .tt-glyph, .tt-hero-tile .tt-glyph, .tt-medallion .tt-glyph, .tt-swatch .tt-glyph { width: 76%; height: 76%; }
@media (orientation: landscape) and (min-width: 560px) {
  .tt-game-main { display: grid; grid-template-columns: minmax(200px, 320px) minmax(0, 1fr); align-items: center; gap: 24px; }
  .tt-board-wrap { width: min(100%, 640px, max(200px, calc(100dvh - 120px))); }
}
@media (min-width: 1024px) {
  .tt-board-wrap { width: min(100%, 640px, max(240px, calc(100dvh - 140px))); }
  .tt-game-main { grid-template-columns: minmax(260px, 340px) minmax(0, 1fr); }
}
`;
