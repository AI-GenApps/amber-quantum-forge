/** Shared rules: page frame, header, chips, cards, lists and the readable disabled button. */
export const baseCss = `
html, body { margin: 0; height: 100%; background: var(--wg-color-background); color: var(--wg-color-text); font-family: var(--wg-font-body); -webkit-text-size-adjust: 100%; overscroll-behavior: none; }
*, *::before, *::after { box-sizing: border-box; }
button { font-family: inherit; }
.cc-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.cc-muted { color: var(--wg-color-text-muted); margin: 4px 0; font-size: 15px; line-height: 1.4; }
.cc-center { text-align: center; }
.cc-stack { display: flex; flex-direction: column; gap: 10px; }
.cc-boot, .cc-page, .cc-home, .cc-onboarding { height: 100%; min-height: 0; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; }
.cc-boot { align-items: center; justify-content: center; text-align: center; }
.cc-boot__title { font: 800 34px/1.1 var(--wg-font-display); color: var(--wg-color-accent); margin: 0; }
.cc-page > * { width: 100%; max-width: 980px; margin-left: auto; margin-right: auto; }
.cc-header { display: grid; grid-template-columns: 48px 1fr auto; align-items: center; gap: 8px; }
.cc-header__title { margin: 0; font: 800 24px/1.15 var(--wg-font-display); }
.cc-wallet { display: flex; gap: 6px; }
.cc-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.cc-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border-radius: 18px; background: var(--wg-color-surface-raised); border: 2px solid var(--wg-color-border); font-weight: 700; font-size: 16px; }
.cc-sprite { display: inline-block; flex: none; background-repeat: no-repeat; }
.cc-sprite--fallback { border-radius: 50%; }
.cc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; }
.cc-grid--three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.cc-columns { display: grid; grid-template-columns: 1fr; gap: 12px; }
.cc-actions { display: grid; gap: 10px; }
.cc-section { font: 700 20px/1.2 var(--wg-font-display); margin: 12px 0 0; }
.cc-facts { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 16px; line-height: 1.35; }
.cc-facts strong { color: var(--wg-color-accent); }
.cc-level-line { margin: 4px 0; font-weight: 700; }
.cc-message { min-height: 1.5em; margin: 0; text-align: center; color: var(--wg-color-success); font-weight: 600; }
.cc-panel { background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); border-radius: var(--wg-radius-md); padding: 4px 0; }
.cc-pips { display: flex; gap: 4px; margin: 8px 0; }
.cc-pip { width: 18px; height: 8px; border-radius: 4px; background: var(--wg-color-star-off); }
.cc-pip--on { background: var(--wg-color-accent); }
.cc-upgrade .wg-btn, .cc-building .wg-btn, .cc-champion-card .wg-btn { margin-top: 8px; }
.cc-skin { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 10px; }
.cc-skin .wg-btn { min-width: 0; padding: 0 4px; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: clip; }
.cc-champion-card__row, .cc-building__row { display: flex; gap: 12px; align-items: center; }
.cc-ability { margin: 0; font-weight: 800; color: var(--wg-color-accent); }
.cc-controls { display: grid; gap: 10px; margin: 0; }
.cc-controls dt { font-weight: 700; }
.cc-controls dd { margin: 2px 0 0; color: var(--wg-color-text-muted); }
.cc-inline-stars .wg-star { width: 1.1em; height: 1.1em; }
.cc-daily-result { font-weight: 700; color: var(--wg-color-success); }
.wg-btn:disabled { opacity: 1; background: var(--wg-color-surface); color: var(--wg-color-text-muted); border: 2px dashed var(--wg-color-border); }
.wg-btn { font-size: 17px; font-weight: 700; }
.wg-toggle { font-size: 17px; }
.wg-card { font-size: 16px; }
.cc-sheet-note { margin: 0 0 8px; }
.cc-node:focus-visible, .cc-pick__item:focus-visible, .cc-swap:focus-visible, .cc-champ:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: 2px; }
@media (min-width: 800px) {
  .cc-columns { grid-template-columns: 1fr 1fr; align-items: start; }
  .cc-actions { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 420px) {
  .cc-grid--three { gap: 8px; }
  .cc-skin { padding: 8px 6px; }
  .cc-header__title { font-size: 21px; }
}
:root[data-contrast="true"] .wg-card, :root[data-contrast="true"] .cc-panel, :root[data-contrast="true"] .cc-chip { border-width: 3px; }
:root[data-contrast="true"] .wg-toggle__track { background: var(--wg-color-background); box-shadow: inset 0 0 0 3px var(--wg-color-text); }
:root[data-contrast="true"] .wg-toggle[aria-checked="true"] .wg-toggle__track { background: var(--wg-color-accent); box-shadow: inset 0 0 0 3px var(--wg-color-text); }
:root[data-contrast="true"] .wg-toggle[aria-checked="true"] .wg-toggle__thumb { background: var(--wg-color-accent-text); }
:root[data-reduced="true"] *, :root[data-reduced="true"] *::before, :root[data-reduced="true"] *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
`;
