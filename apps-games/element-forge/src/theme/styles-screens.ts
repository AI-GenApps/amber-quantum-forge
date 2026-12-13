/** Game screen, sheets, home, lists, the book. */
export const screenCss = `
.ef-game { --board-size: min(100%, 560px, max(220px, calc(100vh - 340px))); --board-size: min(100%, 560px, max(220px, calc(100dvh - 340px))); }
.ef-game__body { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.ef-hud { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ef-stat { padding: 8px 10px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); text-align: center; min-width: 0; }
.ef-stat__label { display: block; font-size: 0.8125rem; color: var(--wg-color-text-muted); }
.ef-stat__value { display: block; font-family: var(--wg-font-display); font-size: 1.35rem; font-weight: 800; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ef-meter { display: flex; flex-direction: column; gap: 6px; padding: 8px 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.ef-meter p { margin: 0; font-size: 0.9375rem; }
.ef-meter[data-live="true"] { border-color: var(--wg-color-focus); }
.ef-game__tools { display: flex; gap: 12px; }
.ef-game__tools > * { flex: 1; }
.ef-note { margin: 0; text-align: center; font-size: 0.875rem; color: var(--wg-color-text-muted); }
.ef-account { display: flex; flex-direction: column; align-items: stretch; gap: 12px; }
.ef-menu { display: flex; flex-direction: column; gap: 12px; }
.ef-entry { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 16px; text-align: left; font: inherit; color: var(--wg-color-text); background: var(--wg-color-surface-raised); border: 2px solid var(--wg-color-border); border-radius: var(--wg-radius-md); cursor: pointer; touch-action: manipulation; }
.ef-entry:active { transform: scale(0.98); }
.ef-entry__main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.ef-entry__title { font-family: var(--wg-font-display); font-weight: 700; }
.ef-entry__hint { font-size: 0.875rem; color: var(--wg-color-text-muted); }
.ef-entry--primary { background: var(--wg-color-accent); color: var(--wg-color-accent-text); border-color: transparent; }
.ef-entry--primary .ef-entry__hint { color: var(--wg-color-accent-text); }
.ef-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ef-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; }
.ef-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); min-height: 48px; }
.ef-row dt, .ef-row__label { color: var(--wg-color-text-muted); }
.ef-row dd, .ef-row__value { margin: 0; font-family: var(--wg-font-display); font-weight: 800; font-variant-numeric: tabular-nums; text-align: right; }
.ef-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.ef-card-entry { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px; text-align: center; min-width: 0; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.ef-card-entry h3 { margin: 0; font-family: var(--wg-font-display); font-size: 1rem; overflow-wrap: anywhere; }
.ef-card-entry p { margin: 0; font-size: 0.875rem; color: var(--wg-color-text-muted); }
.ef-swatch { width: 72px; height: 72px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 28% 22%, rgba(255, 255, 255, 0.4), transparent 58%), var(--fill, #444); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.38), inset 0 0 0 2px rgba(255, 255, 255, 0.2); }
.ef-swatch .ef-art { width: 84%; height: 84%; }
.ef-swatch[data-locked="true"] { background: rgba(0, 0, 0, 0.4); box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.55); }
.ef-swatch[data-locked="true"] .ef-art { filter: brightness(0); opacity: 0.35; }
.ef-chain { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.ef-chain li { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 72px; font-size: 0.8125rem; text-align: center; }
.ef-chain .ef-swatch { width: 56px; height: 56px; }
.ef-section { display: flex; flex-direction: column; gap: 6px; padding: 16px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.ef-section h2 { margin: 0; font-family: var(--wg-font-display); font-size: 1.1rem; color: var(--wg-color-accent); }
.ef-section p { margin: 0; }
.ef-result { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; position: relative; }
.ef-result .ef-swatch { width: 88px; height: 88px; }
.ef-result__score { font-family: var(--wg-font-display); font-size: 2rem; font-weight: 800; margin: 0; }
.ef-result p { margin: 0; }
.ef-embers { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.ef-embers i { position: absolute; bottom: 0; left: calc(var(--x) * 1%); width: 6px; height: 6px; border-radius: 50%; background: #ffb14a; box-shadow: 0 0 8px #ff7a45; opacity: 0; animation: ef-ember 1800ms calc(var(--x) * 18ms) ease-out infinite; }
@keyframes ef-ember { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-120px); } }
.ef-keyart { margin: 0; border-radius: var(--wg-radius-md); overflow: hidden; border: 2px solid var(--wg-color-border); box-shadow: var(--wg-shadow-raised); aspect-ratio: 16 / 7; }
.ef-keyart:empty { display: none; }
.ef-keyart img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 88%; }
.ef-medallion { width: 96px; height: 96px; align-self: center; }
.ef-hero { display: flex; justify-content: center; gap: 6px; padding: 8px 0; }
.ef-hero .ef-swatch { width: 52px; height: 52px; }
@media (min-width: 600px) { .ef-app .wg-overlay--sheet { justify-content: center; align-items: center; padding: 16px; } .ef-app .wg-overlay--sheet .wg-sheet { max-width: 480px; border-radius: var(--wg-radius-lg); } }
@media (min-width: 768px) { .ef-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .ef-col { max-width: 640px; } }
@media (min-width: 900px) and (min-height: 560px) {
  .ef-game .ef-col { max-width: 1040px; }
  .ef-game { --board-size: min(100%, 640px, max(260px, calc(100vh - 160px))); --board-size: min(100%, 640px, max(260px, calc(100dvh - 160px))); }
  .ef-game__body { display: grid; grid-template-columns: minmax(0, 1fr) 320px; align-items: start; grid-template-rows: repeat(3, min-content) 1fr; gap: 12px 24px; }
  .ef-game__body > * { grid-column: 2; }
  .ef-game__body > .ef-game__board { grid-column: 1; grid-row: 1 / -1; }
  .ef-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (orientation: landscape) and (max-height: 520px) {
  .ef-game .ef-col { max-width: 1040px; gap: 8px; }
  .ef-game { --board-size: min(100%, max(200px, calc(100vh - 88px))); --board-size: min(100%, max(200px, calc(100dvh - 88px))); }
  .ef-game__body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(220px, 300px); align-items: start; grid-template-rows: repeat(3, min-content) 1fr; gap: 8px 16px; }
  .ef-game__body > * { grid-column: 2; }
  .ef-game__body > .ef-game__board { grid-column: 1; grid-row: 1 / -1; }
  .ef-game .wg-toast { left: auto; right: 16px; bottom: 12px; transform: none; max-width: 42%; }
  .ef-game .wg-screen, .ef-game.wg-screen { padding-top: calc(env(safe-area-inset-top, 0px) + 8px); padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); }
}
`;
