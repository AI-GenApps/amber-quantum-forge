export const HIT_SELECTOR =
  'button, [role="button"], [role="switch"], [role="tab"], [role="radio"], a[href], input, select';

export const baseCss = `
:root { --tt-hit: 44px; --tt-gap: clamp(5px, 1.7vmin, 11px); --tt-slide: 130ms; --tt-board-bg: color-mix(in srgb, var(--wg-color-background) 55%, #000); --tt-slot: rgba(255, 255, 255, 0.08); --tt-water-top: rgba(79, 211, 196, 0.55); --tt-water-deep: rgba(14, 82, 112, 0.62); color-scheme: dark; }
html, body { margin: 0; height: 100%; background: var(--wg-color-background); color: var(--wg-color-text); font-family: var(--wg-font-body); }
body { -webkit-tap-highlight-color: transparent; overscroll-behavior: none; font-size: 16px; line-height: 1.4; -webkit-font-smoothing: antialiased; }
*, *::before, *::after { box-sizing: border-box; }
button, input, select { font-family: inherit; }
${HIT_SELECTOR} { min-height: var(--tt-hit); min-width: var(--tt-hit); }
button:focus-visible, [role="switch"]:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: 2px; }
.tt-app { position: relative; display: flex; flex-direction: column; height: 100%; height: 100dvh; overflow: hidden; background: var(--wg-color-background); }
.tt-outlet { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; }
.tt-route { min-height: 100%; display: flex; flex-direction: column; }
.tt-screen { position: relative; flex: 1 0 auto; width: 100%; max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; padding: calc(env(safe-area-inset-top, 0px) + 12px) calc(env(safe-area-inset-right, 0px) + 16px) calc(env(safe-area-inset-bottom, 0px) + 16px) calc(env(safe-area-inset-left, 0px) + 16px); }
/* right: 0 keeps the wide screen-reader table from growing the scroll width to the right (programmatic focus scrolled the outlet sideways) */
.tt-sr { position: absolute; right: 0; width: 1px; height: 1px; margin: -1px 0 -1px -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
h1, h2, h3, p { overflow-wrap: anywhere; }
h1:focus { outline: none; }
.tt-brand, .tt-title, .tt-subtitle, .tt-big, .tt-game-title, .tt-stat-value, .tt-daily-title { font-family: var(--wg-font-display); }
.tt-brand { margin: 0; font-size: clamp(2.2rem, 11vw, 3.4rem); line-height: 1.05; font-weight: 800; letter-spacing: 0.02em; text-align: center; }
.tt-tagline { margin: 0; text-align: center; color: var(--wg-color-text-muted); }
.tt-title { margin: 0; flex: 1; min-width: 0; font-size: 1.25rem; font-weight: 800; }
.tt-subtitle { margin: 8px 0 4px; font-size: 1.05rem; font-weight: 700; color: var(--wg-color-accent); }
.tt-body { margin: 0 0 8px; }
.tt-muted { margin: 0; color: var(--wg-color-text-muted); }
.tt-big { margin: 0; font-size: 2.2rem; font-weight: 800; }
.tt-badge { margin: 0; align-self: center; padding: 4px 12px; border-radius: 999px; background: var(--wg-color-accent); color: var(--wg-color-accent-text); font-weight: 700; }
.tt-note { min-height: 1.4em; margin: 0; text-align: center; }
.tt-header { display: flex; align-items: center; gap: 8px; min-height: 48px; }
.tt-header-right { display: flex; gap: 8px; }
.tt-stack { display: flex; flex-direction: column; gap: 8px; }
.tt-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-top: 16px; }
.tt-actions--split { justify-content: space-between; }
.tt-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.tt-article > .tt-muted { margin-top: 14px; }
.tt-article { background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); padding: 16px; }
.tt-link { align-self: center; background: transparent; border: 0; color: var(--wg-color-accent); font: inherit; text-decoration: underline; cursor: pointer; padding: 0 12px; }
.tt-icon { flex: none; }
.tt-app .wg-btn { border-radius: var(--wg-radius-md); font-weight: 700; letter-spacing: 0.02em; }
.tt-app .wg-btn--primary { box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28); }
.tt-app .wg-btn--icon { border-radius: 50%; background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); color: var(--wg-color-text); }
.tt-app .wg-btn--danger { color: var(--wg-color-accent-text); }
.tt-app .wg-sheet__title { color: var(--wg-color-accent); font-size: 1.15rem; }
.wg-overlay .wg-sheet { max-width: 480px; margin: 0 auto; border: 1px solid var(--wg-color-border); }
.tt-app .wg-toggle { border-bottom: 1px solid var(--wg-color-border); padding: 0 12px; }
.tt-app .wg-toggle__track { background: #5B8799; }
.tt-app .wg-toggle[aria-checked="true"] .wg-toggle__track { background: var(--wg-color-accent); }
.tt-app .wg-toggle__thumb { background: #FFFFFF; }
.tt-app .wg-card { border-radius: var(--wg-radius-md); }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.001ms !important; animation-delay: 0ms !important; transition-duration: 0.001ms !important; } }
:root[data-reduced-motion="true"] *, :root[data-reduced-motion="true"] *::before, :root[data-reduced-motion="true"] *::after { animation-duration: 0.001ms !important; animation-delay: 0ms !important; transition-duration: 0.001ms !important; }
`;
