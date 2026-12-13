export const gameCss = `
.mt-game { height: 100%; min-height: 0; display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto auto; grid-template-columns: minmax(0, 1fr); gap: 8px; align-content: stretch; overflow: hidden; }
.mt-stage { min-height: 0; min-width: 0; container-type: size; display: grid; place-items: center; }
.mt-stage .mt-play { width: min(100cqw, 100cqh, 640px); height: min(100cqw, 100cqh, 640px); }
.mt-hud { display: grid; gap: 6px; }
.mt-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.mt-stat { display: grid; justify-items: center; padding: 6px 4px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.mt-stat__label { font-size: 0.75rem; color: var(--wg-color-text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
.mt-stat__value { font-family: var(--wg-font-display); font-size: 1.25rem; font-weight: 800; }
.mt-goal { margin: 0; font-size: 0.9rem; color: var(--wg-color-text); }
.mt-goal__progress { color: var(--wg-color-accent); }
.mt-goal__stars { color: var(--wg-color-text-muted); }
.mt-controls { display: flex; gap: 8px; flex-wrap: wrap; }
.mt-controls .wg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 8px; white-space: nowrap; }
.mt-controls > * { flex: 1 1 0; min-width: 96px; }
@media (orientation: landscape) and (min-width: 560px) {
  .mt-game { grid-template-columns: minmax(0, 1fr) minmax(240px, 340px); grid-template-rows: auto auto auto minmax(0, 1fr); align-content: start; }
  .mt-game > .mt-header { grid-column: 1 / -1; }
  .mt-game > .mt-hud { grid-column: 2; grid-row: 2; align-self: start; }
  .mt-game > .mt-stage { grid-column: 1; grid-row: 2 / span 4; }
  .mt-game > .mt-controls { grid-column: 2; grid-row: 3; align-self: start; flex-direction: column; flex-wrap: nowrap; }
  .mt-controls > * { flex: 0 0 auto; min-width: 0; }
  .mt-game > .mt-linkbtn { grid-column: 2; grid-row: 4; }
}
@media (min-width: 1024px) {
  .mt-screen { max-width: 960px; }
  .mt-game { max-width: 1040px; }
}
@media (max-height: 560px) and (orientation: landscape) { .mt-goal__stars { display: none; } }
`;
