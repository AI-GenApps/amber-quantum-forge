export const HIT_SELECTOR =
  'button, [role="button"], [role="switch"], [role="tab"], [role="radio"], a[href], input, select';

export const baseCss = `
:root { --ch-hit: 44px; --ch-duration-move: 180ms; --ch-duration-sheet: 220ms; --ch-outline: 2px; --ch-gutter: 16px; color-scheme: dark; }
html, body { margin: 0; height: 100%; background: var(--wg-color-background); color: var(--wg-color-text); font-family: var(--wg-font-body); }
body { -webkit-tap-highlight-color: transparent; overscroll-behavior: none; font-size: 16px; line-height: 1.4; -webkit-font-smoothing: antialiased; }
*, *::before, *::after { box-sizing: border-box; }
button, input, select, table, th, td { font-family: inherit; }
${HIT_SELECTOR} { min-height: var(--ch-hit); min-width: var(--ch-hit); }
.ch-app { --ch-safe-area-bottom: env(safe-area-inset-bottom, 0px); --ch-screen-safe-bottom: var(--ch-safe-area-bottom); position: relative; display: flex; flex-direction: column; height: 100%; height: 100dvh; overflow: hidden; background: var(--wg-color-background); font-family: var(--wg-font-body); }
.ch-app[data-nav-visible="true"] { --ch-screen-safe-bottom: 0px; }
.ch-outlet { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; }
.ch-route { min-height: 100%; display: flex; flex-direction: column; }
.ch-screen { position: relative; flex: 1 0 auto; width: 100%; max-width: var(--ch-screen-max, 640px); margin: 0 auto; background: transparent; font-size: 1rem; line-height: 1.4; }
.ch-screen > :not(.ch-backdrop):not(.wg-overlay):not(.wg-toast) { position: relative; z-index: 1; }
.ch-backdrop { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
.ch-backdrop-art, .ch-backdrop img, .ch-backdrop .ch-art-svg { display: block; width: 100%; height: 100%; object-fit: cover; }
.ch-art-svg { width: 100%; height: 100%; display: block; }
.ch-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.ch-title, .ch-brand, .ch-subtitle, .ch-daily-title, .ch-chapter-name, .ch-puzzle-num, .ch-medallion-name, .ch-persona-name, .ch-big, .ch-eyebrow, .ch-panel-name, .ch-banner-text, .ch-row-main, .ch-rating-line, .ch-unlock-line { font-family: var(--wg-font-display); }
.ch-title { margin: 0; font-size: calc(1.05rem * var(--ch-head-scale, 1)); font-weight: var(--ch-head-weight, 700); font-style: var(--ch-head-style, normal); letter-spacing: calc(0.14em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ch-subtitle { margin: var(--wg-space) 0; font-size: calc(0.95rem * var(--ch-head-scale, 1)); font-weight: var(--ch-head-weight, 700); font-style: var(--ch-head-style, normal); letter-spacing: calc(0.12em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); color: var(--wg-color-accent); }
.ch-eyebrow { margin: 0; font-size: calc(0.8rem * var(--ch-head-scale, 1)); font-weight: 600; font-style: var(--ch-head-style, normal); letter-spacing: calc(0.18em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); color: var(--wg-color-accent); }
.ch-brand { margin: 0; font-size: calc(2.6rem * var(--ch-head-scale, 1)); line-height: 1.05; font-weight: var(--ch-head-weight, 700); font-style: var(--ch-head-style, normal); letter-spacing: calc(0.18em * var(--ch-track, 1)); text-align: center; text-transform: var(--ch-head-case, uppercase); }
.ch-tagline { margin: 0; text-align: center; color: var(--wg-color-text-muted); font-size: 0.95rem; }
.ch-body { margin: 0 0 var(--wg-space); }
.ch-muted { color: var(--wg-color-text-muted); margin: 0; }
.ch-big { font-size: 2.4rem; font-weight: 700; margin: 0; }
.ch-header { display: flex; align-items: center; gap: var(--wg-space); min-height: var(--ch-hit); }
.ch-header-right { display: flex; align-items: center; gap: var(--wg-space); }
.ch-chip { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px; background: var(--wg-color-surface-raised); border: 1px solid var(--wg-color-border); font-size: 0.8rem; color: var(--wg-color-text-muted); }
.ch-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--wg-space) * 1.2); }
.ch-stack { display: flex; flex-direction: column; gap: var(--wg-space); }
.ch-actions { display: flex; gap: var(--wg-space); justify-content: flex-end; flex-wrap: wrap; margin-top: calc(var(--wg-space) * 2); }
.ch-group { display: flex; flex-direction: column; gap: 2px; margin-bottom: var(--wg-space); }
.ch-empty { display: flex; flex-direction: column; align-items: center; gap: var(--wg-space); text-align: center; padding: calc(var(--wg-space) * 3) var(--wg-space); }
.ch-note { min-height: 1.4em; margin: 0; text-align: center; color: var(--wg-color-text); }
.ch-row { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); padding: 6px 14px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; cursor: pointer; text-align: left; }
.ch-row-main { font-weight: 600; letter-spacing: calc(0.04em * var(--ch-track, 1)); }
.ch-table { width: 100%; border-collapse: collapse; }
.ch-table th, .ch-table td { padding: 8px 4px; text-align: left; border-bottom: 1px solid var(--wg-color-border); }
.ch-article { background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); padding: calc(var(--wg-space) * 2); }
button:focus-visible, [role="radio"]:focus-visible, [role="tab"]:focus-visible { outline: var(--ch-outline) solid var(--wg-color-focus); outline-offset: 2px; }
.ch-icon { flex: none; }
.ch-app .wg-btn { border-radius: var(--wg-radius-md); font-weight: var(--ch-btn-weight, 700); font-style: var(--ch-btn-style, normal); letter-spacing: calc(0.1em * var(--ch-track, 1)); text-transform: var(--ch-btn-case, uppercase); font-size: calc(0.9rem * var(--ch-btn-scale, 1)); }
.ch-app .wg-btn--large { min-height: 56px; font-size: calc(1rem * var(--ch-btn-scale, 1)); }
.ch-app .wg-btn--primary { box-shadow: 0 10px 24px rgba(var(--ch-accent-rgb, 242, 169, 59), 0.22); }
.ch-app .wg-btn--secondary { background: var(--wg-color-surface); border-width: 1px; }
.ch-app .wg-btn--icon { border-radius: 50%; background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); color: var(--wg-color-text); }
.ch-app .wg-btn--danger { color: var(--wg-color-accent-text); }
.ch-app .wg-card { border-width: 1px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); }
.ch-app .wg-card--raised { background: var(--wg-color-surface-raised); }
.ch-app .wg-card__title, .ch-app .wg-sheet__title { font-weight: var(--ch-head-weight, 700); font-style: var(--ch-head-style, normal); letter-spacing: calc(0.1em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); font-size: calc(0.95rem * var(--ch-head-scale, 1)); color: var(--wg-color-accent); }
.ch-app .wg-sheet, .wg-overlay .wg-sheet { border-top: 1px solid var(--wg-color-border); max-width: 560px; margin: 0 auto; }
.wg-overlay--modal .wg-sheet { border: 1px solid var(--wg-color-border); }
.ch-app .wg-toggle__track { background: var(--ch-edge); }
.ch-app .wg-toggle[aria-checked="true"] .wg-toggle__track { background: var(--wg-color-accent); }
.ch-app .wg-toggle { border-bottom: 1px solid var(--wg-color-border); }
.ch-app .wg-tab { letter-spacing: calc(0.08em * var(--ch-track, 1)); }
@media (prefers-reduced-motion: reduce) { * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; } }
:root[data-reduced-motion="true"] * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }
`;
