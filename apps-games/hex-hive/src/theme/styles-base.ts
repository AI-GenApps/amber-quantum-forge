/** Page-wide rules: box sizing, scrolling, focus, hidden text, reduced motion. */
export const baseCss = `
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wg-color-background); color: var(--wg-color-text); font-family: var(--wg-font-body); overscroll-behavior: none; -webkit-text-size-adjust: 100%; }
#app { height: 100%; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; }
button { -webkit-tap-highlight-color: transparent; }
:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: 2px; }
.hh-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.hh-screen { width: 100%; max-width: 100vw; overflow-x: hidden; }
.hh-center { align-items: center; justify-content: center; text-align: center; }
.hh-column { width: 100%; max-width: 560px; margin-inline: auto; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.hh-header { display: flex; align-items: center; gap: 8px; width: 100%; max-width: 560px; margin-inline: auto; }
.hh-header-actions { display: flex; gap: 8px; }
.hh-title { flex: 1; margin: 0; font-family: var(--wg-font-display); font-size: 22px; line-height: 1.2; overflow-wrap: anywhere; }
.hh-display { margin: 0; font-family: var(--wg-font-display); font-weight: 800; font-size: clamp(34px, 10vw, 54px); line-height: 1.05; color: var(--wg-color-accent); letter-spacing: 0.01em; }
.hh-step-title { margin: 0; font-family: var(--wg-font-display); font-size: 22px; }
.hh-body { margin: 0; font-size: 16px; line-height: 1.5; }
.hh-muted { margin: 0; color: var(--wg-color-text-muted); font-size: 15px; line-height: 1.4; }
.hh-hint { margin: 0 12px 8px; color: var(--wg-color-text-muted); font-size: 14px; line-height: 1.4; }
.hh-stack { display: flex; flex-direction: column; gap: 12px; }
.hh-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.hh-account { display: flex; flex-direction: column; align-items: stretch; gap: 8px; }
.hh-account .ao-badge { align-self: center; }
.hh-sync { display: flex; justify-content: center; }
.hh-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 12px; }
.hh-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.hh-plain { gap: 10px; line-height: 1.45; }
.hh-badges { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.hh-badges li { padding: 4px 12px; border-radius: 999px; background: var(--wg-color-accent); color: var(--wg-color-accent-text); font-weight: 700; font-size: 14px; }
.hh-btn-title { display: block; font-weight: 700; }
.hh-btn-detail { display: block; font-size: 13px; line-height: 1.3; }
.hh-facts { margin: 0; display: flex; flex-direction: column; gap: 10px; }
.hh-facts > div { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.hh-facts dt { color: var(--wg-color-text-muted); }
.hh-facts dd { margin: 0; font-weight: 700; text-align: right; }
.hh-bignum { margin: 0 0 12px; font-family: var(--wg-font-display); font-size: 40px; font-weight: 800; color: var(--wg-color-accent); }
.hh-titleblock { display: flex; flex-direction: column; gap: 4px; text-align: center; }
.hh-home-column { margin-block: auto; gap: 16px; }
.hh-keyart { display: block; width: min(88%, 340px); height: auto; margin: 0 auto; -webkit-mask-image: radial-gradient(ellipse 60% 60% at 50% 50%, #000 58%, transparent 100%); mask-image: radial-gradient(ellipse 60% 60% at 50% 50%, #000 58%, transparent 100%); }
.hh-boot-icon, .hh-medallion { display: block; width: 112px; margin: 0 auto; }
.hh-art-svg { display: block; width: 100%; height: auto; }
.hh-diagram { display: block; width: min(100%, 260px); margin: 0 auto 8px; }
.hh-merge { display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 8px; }
.hh-merge-tile { display: block; width: 64px; }
.hh-merge-plus { font-family: var(--wg-font-display); font-size: 24px; font-weight: 800; color: var(--wg-color-accent); }
.hh-onboarding { align-items: center; text-align: center; }
.hh-onboarding-art { min-height: 150px; display: flex; align-items: center; justify-content: center; width: 100%; }
.hh-ladder { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 12px 8px; }
.hh-ladder li { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
.hh-ladder-tile { display: block; width: 56px; }
.hh-ladder-name { font-size: 13px; line-height: 1.2; }
.wg-sheet { max-width: min(100%, 460px); margin-inline: auto; }
.wg-overlay--sheet .wg-sheet { max-width: 520px; }
@media (min-width: 1024px) {
  .hh-column, .hh-header { max-width: 680px; }
  .hh-body { font-size: 17px; }
}
[data-contrast="high"] .wg-btn--secondary, [data-contrast="high"] .wg-card { border-color: #fff; }
[data-contrast="high"] .wg-sheet { border: 2px solid #fff; }
[data-contrast="high"] .wg-toggle__track { box-sizing: border-box; background: #000; border: 2px solid #fff; }
[data-contrast="high"] .wg-toggle__thumb { top: 1px; left: 1px; background: #fff; }
[data-contrast="high"] .wg-toggle[aria-checked="true"] .wg-toggle__track { background: var(--wg-color-accent); border-color: #fff; }
[data-contrast="high"] .wg-toggle[aria-checked="true"] .wg-toggle__thumb { background: #000; }
[data-motion="reduced"] *, [data-motion="reduced"] *::before, [data-motion="reduced"] *::after { animation-duration: 0s !important; transition-duration: 0s !important; scroll-behavior: auto !important; }
@media (prefers-reduced-motion: reduce) { * { animation-duration: 0s !important; transition-duration: 0s !important; scroll-behavior: auto !important; } }
`;
