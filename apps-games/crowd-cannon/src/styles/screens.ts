/** Rules of the menu screens: home, map, loadout, onboarding, isle. */
export const screensCss = `
.cc-home { display: grid; grid-template-rows: 34% 1fr; gap: 0; padding: 0; }
.cc-home__art { background: var(--wg-color-surface) center / cover no-repeat; min-height: 140px; border-bottom: 3px solid var(--wg-color-border); }
.cc-home__menu { display: flex; flex-direction: column; gap: 12px; padding: 14px 16px calc(env(safe-area-inset-bottom, 0px) + 16px); width: 100%; max-width: 460px; margin: 0 auto; }
.cc-home__head { text-align: center; display: grid; gap: 6px; justify-items: center; }
.cc-home__title { margin: 0; font: 800 38px/1 var(--wg-font-display); color: var(--wg-color-accent); letter-spacing: 0.02em; }
.cc-home__tagline { margin: 0; font-size: 15px; color: var(--wg-color-text-muted); }
.cc-home__nav { display: flex; flex-direction: column; gap: 10px; }
.cc-home__grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.cc-worlds { display: grid; gap: 16px; }
.cc-world__head { display: flex; justify-content: space-between; align-items: flex-end; min-height: 84px; padding: 10px 14px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface) center / cover no-repeat; border: 2px solid var(--wg-color-border); }
.cc-world__name, .cc-world__stars { margin: 0; font: 800 20px/1.2 var(--wg-font-display); background: rgba(7, 9, 32, 0.88); padding: 4px 10px; border-radius: 10px; }
.cc-world__stars { font-size: 16px; }
.cc-levels { list-style: none; margin: 10px 0 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.cc-node { width: 100%; min-height: 60px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); cursor: pointer; padding: 2px; }
.cc-node__n { font: 800 18px/1 var(--wg-font-display); }
.cc-node__stars .wg-star { width: 12px; height: 12px; }
.cc-node__stars { gap: 1px; }
.cc-node[data-state="open"] { border-color: var(--wg-color-accent); }
.cc-node[data-state="cleared"] { background: var(--wg-color-surface-raised); }
.cc-node[data-boss="true"] { border-color: var(--wg-color-danger); }
.cc-node:disabled { cursor: not-allowed; color: var(--wg-color-text-muted); border-style: dashed; }
.cc-pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.cc-pick__item { min-height: 88px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 6px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font-size: 14px; cursor: pointer; text-align: center; }
.cc-pick__item[aria-pressed="true"] { border-color: var(--wg-color-accent); box-shadow: 0 0 0 2px var(--wg-color-accent); }
.cc-pick__item:disabled { border-style: dashed; color: var(--wg-color-text-muted); cursor: not-allowed; }
.cc-pick__none { font: 800 18px/1 var(--wg-font-display); }
.cc-isle { position: relative; }
.cc-isle__bg { position: fixed; inset: 0; z-index: -1; opacity: 0.22; background: center / cover no-repeat; pointer-events: none; }
.cc-onboarding { justify-content: center; max-width: 520px; margin: 0 auto; width: 100%; gap: 16px; }
.cc-onboarding__card { background: var(--wg-color-surface); border: 2px solid var(--wg-color-border); border-radius: var(--wg-radius-lg); padding: 24px 20px; text-align: center; display: grid; gap: 10px; }
.cc-onboarding__card h1 { margin: 0; font: 800 28px/1.1 var(--wg-font-display); color: var(--wg-color-accent); }
.cc-onboarding__card p { margin: 0; font-size: 17px; line-height: 1.4; }
.cc-onboarding__glyph { font: 800 44px/1 var(--wg-font-display); color: var(--wg-color-success); letter-spacing: 0.1em; }
@media (min-width: 900px) {
  .cc-home { grid-template-rows: none; grid-template-columns: 1.1fr 1fr; align-items: stretch; }
  .cc-home__art { min-height: 100%; border-bottom: 0; border-right: 3px solid var(--wg-color-border); }
  .cc-home__menu { justify-content: center; align-self: center; }
  .cc-levels { grid-template-columns: repeat(15, minmax(0, 1fr)); }
}
@media (min-width: 560px) and (max-width: 899px) {
  .cc-levels { grid-template-columns: repeat(8, minmax(0, 1fr)); }
}
@media (max-height: 520px) and (min-aspect-ratio: 6/5) {
  .cc-home { grid-template-rows: none; grid-template-columns: 1fr 1fr; }
  .cc-home__art { min-height: 100%; }
}
`;
