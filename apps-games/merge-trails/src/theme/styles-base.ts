export const baseCss = `
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wg-color-background); }
#app { height: 100%; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; -webkit-text-size-adjust: 100%; }
*, *::before, *::after { box-sizing: border-box; }
.mt-screen { width: 100%; max-width: 720px; margin: 0 auto; min-height: 100%; font-size: 1rem; line-height: 1.4; }
.mt-screen p, .mt-screen li { overflow-wrap: anywhere; }
.mt-center { align-items: center; justify-content: center; text-align: center; }
.mt-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.mt-muted { color: var(--wg-color-text-muted); margin: 0; }
.mt-big { font-family: var(--wg-font-display); font-size: 1.5rem; margin: 8px 0; }
.mt-title { font-family: var(--wg-font-display); font-size: clamp(1.8rem, 7vw, 2.6rem); line-height: 1.1; margin: 0; color: var(--wg-color-accent); }
.mt-screen.mt-home { max-width: 520px; justify-content: center; }
.mt-hero { display: grid; gap: 8px; padding: 24px 0 8px; text-align: center; }
.mt-menu { display: grid; gap: 12px; }
.mt-row { display: flex; gap: 8px; }
.mt-row > * { flex: 1 1 0; min-width: 0; }
.mt-stack { display: grid; gap: 8px; margin-top: 12px; }
.mt-menu .mt-row .wg-btn { padding: 0 6px; font-size: 0.95rem; }
.mt-hero__art { width: min(46vw, 180px); margin: 0 auto; }
.mt-btn__sub { display: block; font-size: 0.8rem; font-weight: 400; opacity: 0.9; }
.mt-header { display: flex; align-items: center; gap: 8px; }
.mt-header__title { flex: 1; margin: 0; font-family: var(--wg-font-display); font-size: 1.25rem; text-align: center; overflow-wrap: anywhere; }
.mt-linkbtn { align-self: center; min-height: 48px; padding: 0 16px; background: none; border: 0; color: var(--wg-color-accent); font: inherit; text-decoration: underline; cursor: pointer; }
.mt-facts { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; margin: 0; }
.mt-facts dt { color: var(--wg-color-text-muted); }
.mt-facts dd { margin: 0; font-weight: 700; text-align: right; }
.mt-chapter { display: grid; gap: 8px; }
.mt-chapter__title { margin: 8px 0 0; font-family: var(--wg-font-display); font-size: 1.1rem; }
.mt-trail { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.mt-level { display: grid; justify-items: center; gap: 2px; min-height: 64px; padding: 6px 2px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.mt-level--done { border-color: var(--wg-color-accent); }
.mt-level--locked { opacity: 0.7; cursor: not-allowed; background: var(--wg-color-surface); }
.mt-level:focus-visible { outline: 3px solid var(--wg-color-focus); outline-offset: 2px; }
.mt-level__num { font-family: var(--wg-font-display); font-size: 1.3rem; font-weight: 800; display: grid; place-items: center; min-height: 28px; }
.mt-level__stars .wg-star { width: 14px; height: 14px; }
.mt-level__stars .wg-stars { gap: 1px; }
.mt-lesson { display: grid; gap: 8px; padding: 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); }
.mt-lesson__title { margin: 0; font-family: var(--wg-font-display); font-size: 1.15rem; }
.mt-lesson p { margin: 0; }
.mt-lesson__boards { display: flex; align-items: center; justify-content: center; gap: 8px; }
.mt-lesson__boards figure { margin: 0; width: min(36vw, 150px); text-align: center; font-size: 0.8rem; color: var(--wg-color-text-muted); }
.mt-lesson__arrow { font-size: 1.6rem; color: var(--wg-color-accent); }
.mt-onboarding { justify-content: center; }
.mt-result__stars { display: flex; justify-content: center; font-size: 1.6rem; margin: 4px 0 8px; }
.mt-result__facts { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; text-align: center; }
.wg-sheet:focus-visible { outline: none; }
@media (min-width: 700px) {
  .wg-overlay--sheet { align-items: center; justify-content: center; padding: 16px; }
  .wg-overlay--sheet .wg-sheet { max-width: 480px; border-radius: var(--wg-radius-lg); }
  .mt-trail { grid-template-columns: repeat(8, minmax(0, 1fr)); }
}
html[data-contrast="true"] .wg-btn--secondary, html[data-contrast="true"] .wg-card { border-color: #fff; }
`;
