export const HIT_SELECTOR =
  'button, [role="button"], [role="switch"], [role="tab"], [role="radio"], a[href], input, select';

export const baseCss = `
:root { --ch-hit: 44px; --ch-duration-move: 180ms; --ch-duration-sheet: 220ms; --ch-outline: 2px; }
html, body { margin: 0; height: 100%; background: var(--wg-color-background); color: var(--wg-color-text); font-family: var(--wg-font-body); }
body { -webkit-tap-highlight-color: transparent; overscroll-behavior: none; font-size: 16px; line-height: 1.4; }
*, *::before, *::after { box-sizing: border-box; }
button, input, select, table, th, td { font-family: inherit; }
${HIT_SELECTOR} { min-height: var(--ch-hit); min-width: var(--ch-hit); }
.ch-app { position: relative; height: 100%; overflow: hidden; background: var(--wg-color-background); font-family: var(--wg-font-body); }
.ch-outlet { height: 100%; overflow-y: auto; overflow-x: hidden; }
.ch-route { min-height: 100%; }
.ch-screen { position: relative; font-size: 1rem; line-height: 1.4; }
.ch-screen > :not(.ch-backdrop):not(.wg-overlay):not(.wg-toast) { position: relative; z-index: 1; }
.ch-backdrop { position: absolute; inset: 0; z-index: 0; overflow: hidden; opacity: 0.5; pointer-events: none; }
.ch-backdrop-art, .ch-backdrop img, .ch-backdrop .ch-art-svg { display: block; width: 100%; height: 100%; object-fit: cover; }
.ch-art-svg { width: 100%; height: 100%; display: block; }
.ch-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.ch-title, .ch-brand, .ch-subtitle, .ch-daily-title, .ch-chapter-name, .ch-puzzle-num, .ch-medallion-name, .ch-persona-name, .ch-big, .ch-portrait-initial { font-family: var(--wg-font-display); }
.ch-title { margin: 0; font-size: 1.35rem; font-weight: 700; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ch-subtitle { margin: 0 0 var(--wg-space); font-size: 1.1rem; font-weight: 600; }
.ch-brand { margin: 0; font-size: 2.8rem; line-height: 1.05; font-weight: 800; text-align: center; }
.ch-tagline { margin: 0; text-align: center; color: var(--wg-color-text-muted); }
.ch-body { margin: 0 0 var(--wg-space); }
.ch-muted { color: var(--wg-color-text-muted); margin: 0; }
.ch-big { font-size: 2.6rem; font-weight: 800; margin: 0; }
.ch-header { display: flex; align-items: center; gap: var(--wg-space); min-height: var(--ch-hit); }
.ch-header-right { display: flex; align-items: center; gap: var(--wg-space); }
.ch-chip { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px; background: var(--wg-color-surface-raised); border: 1px solid var(--wg-color-border); font-size: 0.85rem; }
.ch-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--wg-space) * 1.2); }
.ch-stack { display: flex; flex-direction: column; gap: var(--wg-space); }
.ch-actions { display: flex; gap: var(--wg-space); justify-content: flex-end; flex-wrap: wrap; margin-top: calc(var(--wg-space) * 2); }
.ch-group { display: flex; flex-direction: column; gap: 2px; margin-bottom: var(--wg-space); }
.ch-empty { display: flex; flex-direction: column; align-items: center; gap: var(--wg-space); text-align: center; padding: calc(var(--wg-space) * 3) var(--wg-space); }
.ch-note { min-height: 1.4em; margin: 0; text-align: center; color: var(--wg-color-text); }
.ch-row { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); padding: 6px 14px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; cursor: pointer; text-align: left; }
.ch-row-main { font-family: var(--wg-font-display); font-weight: 600; }
.ch-table { width: 100%; border-collapse: collapse; }
.ch-table th, .ch-table td { padding: 6px 4px; text-align: left; border-bottom: 1px solid var(--wg-color-border); }
.ch-article { background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); border-radius: var(--wg-radius-md); padding: calc(var(--wg-space) * 2); }
button:focus-visible, [role="radio"]:focus-visible, [role="tab"]:focus-visible { outline: var(--ch-outline) solid var(--wg-color-focus); outline-offset: 2px; }
.ch-icon { flex: none; }
@media (prefers-reduced-motion: reduce) { * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; } }
:root[data-reduced-motion="true"] * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }
`;
