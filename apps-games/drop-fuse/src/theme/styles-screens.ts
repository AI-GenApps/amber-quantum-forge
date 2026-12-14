export const screensCss = `
.df-game { height: 100%; min-height: 560px; display: grid; gap: 8px; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto auto minmax(0, 1fr); grid-template-areas: "head" "hud" "side" "board"; align-content: stretch; }
.df-game > .df-header { grid-area: head; }
.df-stage { display: contents; }
.df-hud { grid-area: hud; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; }
.df-hud-cell { padding: 6px 10px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); min-width: 0; }
.df-hud-cell dt { font-size: 0.7rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--wg-color-text-muted); }
.df-hud-cell dd { margin: 0; font-family: var(--wg-font-display); font-weight: 800; font-size: 1.1rem; overflow-wrap: anywhere; }
.df-side { grid-area: side; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; }
.df-hint { grid-column: 1 / -1; grid-row: 2; margin: 0; min-height: 1.4em; font-size: 0.85rem; text-align: center; color: var(--wg-color-text-muted); }
.df-undo { width: auto; white-space: nowrap; padding: 0 12px; display: inline-flex; align-items: center; gap: 6px; }
.df-queue { display: flex; align-items: flex-end; gap: 14px; min-width: 0; }
.df-queue-next, .df-queue-later { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
.df-queue-row { display: flex; gap: 6px; }
.df-queue-row .df-chip { width: 38px; height: 38px; }
.df-undo-count { font-variant-numeric: tabular-nums; }
.df-home { display: flex; flex-direction: column; gap: 12px; }
.df-backdrop { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; pointer-events: none; }
.df-home > *:not(.df-backdrop) { position: relative; z-index: 1; }
.df-hero { display: flex; justify-content: center; align-items: flex-end; gap: 8px; min-height: 84px; margin-top: 44px; }
.df-hero-art { max-width: 100%; max-height: 220px; }
.df-hero-tile { width: 52px; height: 52px; transform: translateY(calc(var(--i) * -6px)); animation: df-float 3.2s ease-in-out infinite; animation-delay: calc(var(--i) * -400ms); }
.df-brand { margin: 0; text-align: center; font-family: var(--wg-font-display); font-weight: 900; font-size: clamp(2rem, 9vw, 3rem); line-height: 1.05; letter-spacing: 0.04em; color: var(--wg-color-text); text-shadow: 0 0 24px rgba(181, 140, 255, 0.5); overflow-wrap: anywhere; }
.df-tagline { margin: 0; text-align: center; color: var(--wg-color-text-muted); }
.df-menu { margin-top: 8px; }
.df-btn-stack { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 0; }
.df-btn-stack small { font-size: 0.8rem; font-weight: 600; letter-spacing: 0; }
.df-tools { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: auto; padding-top: 8px; }
.df-tool { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 64px; padding: 8px 2px; background: var(--wg-color-surface); color: var(--wg-color-text); border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); font-size: 0.78rem; font-weight: 600; text-align: center; cursor: pointer; overflow-wrap: anywhere; }
.df-diagram { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 14px; border-radius: var(--wg-radius-md); background: var(--df-board); border: 1px solid var(--wg-color-border); }
.df-diagram .df-chip { width: 48px; height: 48px; }
.df-diagram-sign { font-size: 1.6rem; font-weight: 800; color: var(--df-ember); }
.df-step { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
.df-ladder { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 10px; }
.df-ladder-item { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 0.85rem; text-align: center; }
.df-ladder-item[data-reached="false"] .df-chip { filter: grayscale(1) brightness(0.55); }
.df-onboarding { min-height: 100%; }
@media (max-width: 480px) { .df-undo-text { display: none; } }
@keyframes df-float { 0%, 100% { translate: 0 0; } 50% { translate: 0 -8px; } }
@media (orientation: landscape) and (min-width: 700px), (min-width: 900px) {
  .df-game { grid-template-columns: minmax(260px, 1fr) minmax(0, 1.15fr); grid-template-rows: auto auto auto minmax(0, 1fr); grid-template-areas: "head board" "hud board" "side board" ". board"; column-gap: 24px; max-width: 1040px; }
  .df-screen.df-game { max-width: 1040px; }
  .df-side { grid-template-columns: 1fr; justify-items: stretch; align-content: start; gap: 12px; }
  .df-queue { justify-content: flex-start; gap: 28px; }
  .df-chip--next { width: 64px; height: 64px; }
  .df-queue-row .df-chip { width: 46px; height: 46px; }
  .df-hint { grid-row: auto; grid-column: auto; }
  .df-undo { width: 100%; justify-content: center; }
  .df-well { min-height: 0; }
}
@media (orientation: landscape) and (max-height: 520px) {
  .df-game { min-height: 100%; }
  .df-well { min-height: 0; }
}
@media (min-width: 900px) { .df-screen:not(.df-game) { max-width: 720px; } .df-tools { grid-template-columns: repeat(4, 1fr); } }
:root[data-reduced-motion="true"] .df-hero-tile { animation: none; }
`;
