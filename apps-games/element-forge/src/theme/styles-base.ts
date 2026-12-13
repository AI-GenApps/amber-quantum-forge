/** App shell, typography and shared controls. */
export const baseCss = `
.ef-app { box-sizing: border-box; height: 100%; display: flex; flex-direction: column; color: var(--wg-color-text); font-family: var(--wg-font-body); font-size: 16px; line-height: 1.45; background: radial-gradient(120% 55% at 50% 112%, rgba(255, 122, 69, 0.2), transparent 62%), var(--wg-color-background); -webkit-tap-highlight-color: transparent; }
.ef-app *, .ef-app *::before, .ef-app *::after { box-sizing: border-box; }
.ef-app .wg-screen { background: transparent; min-width: 0; }
.ef-outlet { flex: 1; min-height: 0; min-width: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
.ef-route { min-height: 100%; animation: ef-fade 180ms ease-out; }
@keyframes ef-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.ef-col { width: 100%; max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.ef-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.ef-bar { display: flex; align-items: center; gap: 8px; min-height: 48px; }
.ef-bar h1 { flex: 1; min-width: 0; margin: 0; font-family: var(--wg-font-display); font-size: 1.3rem; line-height: 1.2; text-align: center; overflow-wrap: anywhere; }
.ef-bar__spacer { width: 48px; flex: none; }
.ef-title { margin: 0; font-family: var(--wg-font-display); font-size: clamp(2rem, 9vw, 3rem); line-height: 1.05; letter-spacing: 0.01em; color: var(--wg-color-accent); text-align: center; }
.ef-tagline { margin: 4px 0 0; text-align: center; text-wrap: balance; color: var(--wg-color-text-muted); }
.ef-h2 { margin: 0 0 4px; font-family: var(--wg-font-display); font-size: 1.1rem; }
.ef-body { margin: 0; }
.ef-muted { color: var(--wg-color-text-muted); }
.ef-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.ef-actions > * { flex: 1 1 140px; }
.ef-app a { color: var(--wg-color-focus); }
.ef-app .wg-btn:focus-visible, .ef-board:focus-visible, .ef-entry:focus-visible, .ef-icon:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: 2px; }
.ef-icon { width: 24px; height: 24px; flex: none; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.ef-app[data-contrast="true"] .wg-card, .ef-app[data-contrast="true"] .ef-entry { border-color: #ffffff; }
.ef-app[data-reduced="true"] *, .ef-app[data-reduced="true"] *::before, .ef-app[data-reduced="true"] *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
@media (prefers-reduced-motion: reduce) { .ef-app *, .ef-app *::before, .ef-app *::after { animation: none !important; transition: none !important; } }
`;
