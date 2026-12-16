/**
 * Landscape and desktop layout (issue #67). Every rule here sits inside `min-aspect-ratio: 6/5`, so a
 * portrait phone, a portrait tablet and the native apps (portrait-locked) never match and render
 * exactly as they did before. The simulation and the arena's logical size are untouched: only the
 * DOM around the canvas moves.
 *
 * Tiers (all landscape): the base tier suits 1024x768 and 1280x720 windows, `xl` (1500x860 and up)
 * widens the side panels and sizes the type up for 1920x1080, and `compact` (height under 560 px or
 * width under 760 px: a phone on its side in a portal) shrinks the panels so the arena keeps its size.
 */
const LANDSCAPE = "(min-aspect-ratio: 6/5)";
// 1920x1080, and an iPad Pro on its side (1366x1024).
const XL = `${LANDSCAPE} and (min-width: 1500px) and (min-height: 860px), ${LANDSCAPE} and (min-width: 1300px) and (min-height: 960px)`;
const COMPACT = `${LANDSCAPE} and (max-height: 559px), ${LANDSCAPE} and (max-width: 759px)`;

/** The menu backdrop (key art) as a CSS value, or `none` when the file is missing. */
export const landscapeCss = (menuArt: string | null): string => `
.cc-scenery { display: none; }
.cc-hud-keys { display: none; }
@media ${LANDSCAPE} {
  html { background: #0a0d26; }
  body { background: transparent; }
  body::before { content: ""; position: fixed; inset: -24px; z-index: -1; pointer-events: none; background: radial-gradient(ellipse 80% 80% at 50% 45%, rgba(15, 18, 48, 0.55), rgba(7, 9, 32, 0.92)), ${menuArt ? `url("${menuArt}") center / cover no-repeat` : "none"}; filter: blur(10px) saturate(1.1); }
  body:has(.cc-battle)::before { display: none; }
  .wg-screen { background: transparent; }
  .cc-page { --cc-col: 1056px; background: linear-gradient(90deg, transparent calc(50% - var(--cc-col) / 2 - 56px), rgba(10, 13, 38, 0.66) calc(50% - var(--cc-col) / 2), rgba(10, 13, 38, 0.66) calc(50% + var(--cc-col) / 2), transparent calc(50% + var(--cc-col) / 2 + 56px)) local; }
  .cc-page > * { max-width: 980px; }
  .cc-home { background: radial-gradient(ellipse 60% 70% at 72% 50%, #232a68 0%, #0e1233 60%, #090c24 100%); }
  .cc-home__art { border-right: 0; box-shadow: inset -90px 0 80px -40px rgba(10, 13, 38, 0.9); }
  .cc-home__menu { max-width: 500px; margin: auto; align-self: start; padding: 28px 28px calc(env(safe-area-inset-bottom, 0px) + 28px); border-radius: var(--wg-radius-lg); background: rgba(10, 13, 38, 0.62); border: 2px solid rgba(58, 65, 144, 0.7); box-shadow: 0 18px 60px rgba(0, 0, 0, 0.5); }
  .wg-overlay--sheet { justify-content: center; }
  .wg-overlay--sheet .wg-sheet { max-width: 560px; }

  .cc-battle { --cc-pw: 240px; --cc-pad: 12px; --cc-gap: 14px; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); padding: calc(env(safe-area-inset-top, 0px) + var(--cc-pad)) env(safe-area-inset-right, 0px) calc(env(safe-area-inset-bottom, 0px) + var(--cc-pad)) env(safe-area-inset-left, 0px); isolation: isolate; }
  .cc-scenery { display: flex; justify-content: center; position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; background: #070920; }
  .cc-scenery__tile { flex: none; height: 100%; margin-inline: -1px; aspect-ratio: 1080 / 1920; background: var(--cc-scenery) center / 100% 100% no-repeat; }
  .cc-scenery__tile:nth-child(even) { transform: scaleX(-1); }
  .cc-scenery::after { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse 34% 62% at 50% 50%, rgba(255, 184, 77, 0.2), transparent 70%), radial-gradient(ellipse 75% 85% at 50% 50%, rgba(7, 9, 32, 0.38) 35%, rgba(7, 9, 32, 0.88) 100%); }

  .cc-hud-top, .cc-hud-bottom { position: relative; z-index: 1; margin-inline: var(--cc-gap); padding: 14px; background: rgba(15, 18, 48, 0.86); border: 2px solid var(--wg-color-border); border-radius: var(--wg-radius-lg); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); min-width: 0; width: min(calc(100% - 2 * var(--cc-gap)), var(--cc-pw)); }
  .cc-hud-top { grid-column: 1; grid-row: 1; align-self: start; justify-self: end; grid-template-columns: 48px minmax(0, 1fr); gap: 8px 10px; }
  .cc-hud-integrity { grid-column: 1 / -1; }
  .cc-hud-bottom { grid-column: 3; grid-row: 1; align-self: end; justify-self: start; flex-direction: column; align-items: stretch; justify-content: flex-end; gap: 10px; }
  .cc-battle[data-lefty="true"] .cc-hud-top { grid-column: 3; justify-self: start; }
  .cc-battle[data-lefty="true"] .cc-hud-bottom { grid-column: 1; justify-self: end; flex-direction: column; }
  .cc-hud-title span { overflow: visible; text-overflow: clip; white-space: normal; }
  .cc-crowd { text-align: center; min-width: 0; }
  .cc-crowd__n { font-size: 36px; }
  .cc-swap, .cc-champ { width: 100%; justify-content: center; }
  .cc-hud-keys { display: block; grid-column: 1 / -1; margin: 2px 0 0; font-size: 13px; line-height: 1.4; color: var(--wg-color-text-muted); }
  .cc-arena-frame { grid-column: 2; grid-row: 1; position: relative; z-index: 1; height: 100%; aspect-ratio: 1000 / 1800; flex: none; border-radius: 14px; overflow: hidden; box-shadow: 0 0 0 3px var(--wg-color-border), 0 0 0 6px rgba(7, 9, 32, 0.75), 0 0 60px 8px rgba(255, 184, 77, 0.16), 0 24px 60px rgba(0, 0, 0, 0.6); }
}
@media ${XL} {
  .cc-battle { --cc-pw: 300px; --cc-pad: 16px; --cc-gap: 20px; }
  .cc-hud-top, .cc-hud-bottom { padding: 18px; }
  .cc-hud-title strong { font-size: 22px; }
  .cc-hud-title span, .cc-hud-tower__label { font-size: 16px; }
  .cc-hud-integrity { font-size: 20px; }
  .cc-tower-bar { height: 12px; }
  .cc-crowd__n { font-size: 46px; }
  .cc-crowd__label { font-size: 15px; }
  .cc-hud-keys { font-size: 14px; }
  .cc-page { --cc-col: 1216px; }
  .cc-page > * { max-width: 1120px; }
  .cc-home__menu { max-width: 560px; }
  .cc-home__title { font-size: 52px; }
}
@media ${COMPACT} {
  .cc-battle { --cc-pw: 188px; --cc-pad: 8px; --cc-gap: 10px; }
  .cc-hud-top, .cc-hud-bottom { padding: 10px; gap: 6px; }
  .cc-hud-keys { display: none; }
  .cc-crowd__n { font-size: 28px; }
  .cc-champ { min-height: 56px; }
  .cc-champ__ring { width: 44px; height: 44px; }
}
@media (hover: none) and (pointer: coarse) { .cc-hud-keys { display: none !important; } }
`;
