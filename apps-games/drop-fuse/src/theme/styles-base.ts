export const HIT_SELECTOR =
  'button, [role="button"], [role="switch"], [role="tab"], a[href], input, select';

export const baseCss = `
:root { --df-hit: 44px; --df-move: 130ms; color-scheme: dark; }
html, body { margin: 0; height: 100%; background: var(--wg-color-background); color: var(--wg-color-text); font-family: var(--wg-font-body); }
body { -webkit-tap-highlight-color: transparent; overscroll-behavior: none; font-size: 16px; line-height: 1.4; -webkit-font-smoothing: antialiased; }
*, *::before, *::after { box-sizing: border-box; }
button, input, select { font-family: inherit; }
${HIT_SELECTOR} { min-height: var(--df-hit); min-width: var(--df-hit); }
.df-app { position: relative; height: 100%; height: 100dvh; overflow: hidden; background: radial-gradient(120% 70% at 50% 0%, var(--wg-color-surface-raised) 0%, var(--wg-color-background) 62%); }
.df-outlet { height: 100%; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; }
.df-screen { width: 100%; max-width: 680px; margin: 0 auto; background: transparent; position: relative; }
.df-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.df-header { display: flex; align-items: center; gap: var(--wg-space); min-height: 48px; }
.df-header-right { display: flex; align-items: center; gap: var(--wg-space); }
.df-title { margin: 0; flex: 1; min-width: 0; font-family: var(--wg-font-display); font-size: 1.15rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; overflow-wrap: anywhere; }
.df-subtitle { margin: calc(var(--wg-space) * 2) 0 var(--wg-space); font-family: var(--wg-font-display); font-size: 1rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--wg-color-accent); }
.df-eyebrow { margin: 0; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--wg-color-text-muted); }
.df-body { margin: 0 0 var(--wg-space); }
.df-muted { margin: 0; color: var(--wg-color-text-muted); }
.df-center-text { text-align: center; }
.df-note { min-height: 1.4em; margin: var(--wg-space) 0 0; text-align: center; }
.df-stack { display: flex; flex-direction: column; gap: var(--wg-space); }
.df-actions { display: flex; gap: var(--wg-space); justify-content: flex-end; flex-wrap: wrap; margin-top: calc(var(--wg-space) * 2); }
.df-scroll { display: flex; flex-direction: column; gap: var(--wg-space); flex: 1; min-height: 0; }
.df-center { justify-content: center; }
.df-icon { flex: none; }
.df-rows { margin: 0; }
.df-row { display: flex; justify-content: space-between; gap: var(--wg-space); padding: 10px 0; border-bottom: 1px solid var(--wg-color-border); }
.df-row:last-child { border-bottom: 0; }
.df-row dt { color: var(--wg-color-text-muted); }
.df-row dd { margin: 0; font-weight: 700; text-align: right; overflow-wrap: anywhere; }
.df-badge { margin: 0 0 var(--wg-space); padding: 4px 12px; border-radius: 999px; background: var(--wg-color-accent); color: var(--wg-color-accent-text); font-weight: 800; text-align: center; }
.df-stats { display: grid; grid-template-columns: 1fr 1fr; gap: var(--wg-space); margin: 0 0 var(--wg-space); }
.df-stat { padding: 10px 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface-raised); }
.df-stat dt { font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--wg-color-text-muted); }
.df-stat dd { margin: 0; font-size: 1.3rem; font-weight: 800; font-family: var(--wg-font-display); overflow-wrap: anywhere; }
.df-setting { border-bottom: 1px solid var(--wg-color-border); padding-bottom: var(--wg-space); margin-bottom: var(--wg-space); }
.df-setting:last-child { border-bottom: 0; margin-bottom: 0; }
.df-hint-line { margin: 0 calc(var(--wg-space) * 1.5); font-size: 0.85rem; color: var(--wg-color-text-muted); }
.df-boot { height: 100%; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--wg-color-text-muted); }
.df-spinner { width: 36px; height: 36px; border-radius: 50%; border: 4px solid var(--wg-color-border); border-top-color: var(--wg-color-accent); animation: df-spin 900ms linear infinite; }
button:focus-visible, [role="switch"]:focus-visible, [role="tab"]:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: 2px; }
.wg-btn { font-weight: 800; letter-spacing: 0.04em; }
.wg-btn--primary { box-shadow: 0 8px 22px rgba(181, 140, 255, 0.28); }
.wg-btn:disabled { opacity: 1; background: var(--wg-color-surface); color: var(--wg-color-text-muted); border-color: var(--wg-color-border); box-shadow: none; }
.wg-btn--icon { border-radius: 50%; background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); color: var(--wg-color-text); }
.wg-card { background: var(--wg-color-surface); }
.wg-card__title, .wg-sheet__title { font-size: 0.95rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--wg-color-accent); }
.wg-sheet { max-width: 560px; margin: 0 auto; border-top: 1px solid var(--wg-color-border); }
.wg-overlay--modal .wg-sheet { border: 1px solid var(--wg-color-border); }
.wg-toggle { border-radius: var(--wg-radius-md); }
.wg-toggle__track { background: var(--wg-color-border); }
.wg-toggle[aria-checked="true"] .wg-toggle__track { background: var(--wg-color-accent); }
.wg-toggle__thumb { background: var(--wg-color-text); }
.wg-toggle[aria-checked="true"] .wg-toggle__thumb { background: var(--wg-color-accent-text); }
@keyframes df-spin { to { transform: rotate(360deg); } }
`;
