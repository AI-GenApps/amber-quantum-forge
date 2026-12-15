/** Rules of the battle screen: HUD, arena frame, sheets, perf overlay. */
export const battleCss = `
.cc-battle { position: relative; height: 100%; display: flex; flex-direction: column; background: var(--wg-color-background); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; overflow: hidden; }
.cc-hud-top { display: grid; grid-template-columns: 48px 1fr auto; align-items: center; gap: 4px 10px; padding: calc(env(safe-area-inset-top, 0px) + 6px) calc(env(safe-area-inset-right, 0px) + 12px) 4px calc(env(safe-area-inset-left, 0px) + 12px); }
.cc-hud-title { display: grid; line-height: 1.2; min-width: 0; }
.cc-hud-title strong { font: 800 18px/1.15 var(--wg-font-display); }
.cc-hud-title span { font-size: 14px; color: var(--wg-color-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cc-hud-integrity { display: inline-flex; align-items: center; gap: 4px; font-weight: 800; font-size: 17px; color: var(--wg-color-danger); }
.cc-hud-tower { grid-column: 1 / -1; display: grid; gap: 2px; }
.cc-hud-tower__label { font-size: 14px; font-weight: 700; }
.cc-tower-bar { height: 10px; }
.cc-tower-bar .wg-progress__fill { background: var(--wg-color-danger); transition: none; }
.cc-arena-frame { position: relative; flex: 1 1 auto; min-height: 0; min-width: 0; }
.cc-arena { position: absolute; inset: 0; touch-action: none; }
.cc-arena canvas { display: block; width: 100%; height: 100%; }
.cc-arena__error { padding: 16px; text-align: center; }
.cc-coach { position: absolute; left: 6%; right: 6%; top: 12px; margin: 0; padding: 8px 12px; text-align: center; font-size: 15px; font-weight: 700; line-height: 1.3; background: rgba(15, 18, 48, 0.92); border: 2px solid var(--wg-color-accent); border-radius: var(--wg-radius-md); pointer-events: none; }
.cc-hud-bottom { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px calc(env(safe-area-inset-right, 0px) + 12px) calc(env(safe-area-inset-bottom, 0px) + 8px) calc(env(safe-area-inset-left, 0px) + 12px); }
.cc-crowd { display: grid; line-height: 1.1; min-width: 56px; }
.cc-crowd__n { font: 800 28px/1 var(--wg-font-display); color: var(--wg-color-accent); }
.cc-crowd__label { font-size: 13px; color: var(--wg-color-text-muted); }
.cc-swap { min-width: 84px; min-height: 56px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 12px; border-radius: 28px; border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font-size: 15px; font-weight: 700; cursor: pointer; }
.cc-light { width: 16px; height: 16px; flex: none; }
.cc-light--warm { background: #ffb84d; border-radius: 50%; }
.cc-light--cool { background: #4dd8d0; transform: rotate(45deg) scale(0.85); }
.cc-champ { --cc-charge: 0; display: inline-flex; align-items: center; gap: 8px; min-height: 64px; padding: 0 14px 0 4px; border-radius: 32px; border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); cursor: pointer; font-size: 16px; font-weight: 800; }
.cc-champ__ring { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle closest-side, var(--wg-color-surface) 78%, transparent 80%), conic-gradient(var(--wg-color-accent) calc(var(--cc-charge) * 1%), var(--wg-color-border) 0); flex: none; }
.cc-champ--ready { border-color: var(--wg-color-accent); box-shadow: 0 0 0 3px var(--wg-color-accent); animation: cc-pulse 1s ease-in-out infinite; }
.cc-champ:disabled { cursor: default; opacity: 1; color: var(--wg-color-text-muted); }
.cc-result { text-align: center; }
.cc-result__stars { font-size: 36px; justify-content: center; margin: 4px 0 8px; }
.cc-result__rows { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 0 10px; }
.cc-result__rows div { background: var(--wg-color-surface-raised); border-radius: var(--wg-radius-sm); padding: 6px; }
.cc-result__rows dt { font-size: 13px; color: var(--wg-color-text-muted); }
.cc-result__rows dd { margin: 0; font: 800 20px/1.2 var(--wg-font-display); }
.cc-result__rewards { display: flex; justify-content: center; gap: 8px; margin: 4px 0; }
.cc-result__note { margin: 4px 0 10px; color: var(--wg-color-success); font-weight: 700; }
.cc-result__actions { display: grid; gap: 8px; margin-top: 8px; }
.cc-perf { position: absolute; left: 4px; bottom: 4px; z-index: 50; padding: 2px 6px; font: 12px/1.3 ui-monospace, monospace; background: rgba(0, 0, 0, 0.8); color: #fff; border-radius: 4px; pointer-events: none; }
@keyframes cc-pulse { 50% { box-shadow: 0 0 0 7px rgba(255, 184, 77, 0.5); } }
.cc-battle[data-lefty="true"] .cc-hud-bottom { flex-direction: row-reverse; }
@media (min-aspect-ratio: 6/5) {
  .cc-battle { display: grid; grid-template-columns: minmax(180px, 1fr) auto minmax(180px, 1fr); grid-template-rows: minmax(0, 1fr); }
  .cc-hud-top { grid-column: 1; grid-row: 1; align-self: start; grid-template-columns: 48px 1fr; padding: 16px 12px; }
  .cc-hud-integrity { grid-column: 1 / -1; }
  .cc-arena-frame { grid-column: 2; grid-row: 1; height: 100%; aspect-ratio: 1000 / 1800; flex: none; }
  .cc-hud-bottom { grid-column: 3; grid-row: 1; flex-direction: column; justify-content: flex-end; align-items: stretch; padding: 16px 12px; }
  .cc-battle[data-lefty="true"] .cc-hud-bottom { flex-direction: column; grid-column: 1; }
  .cc-battle[data-lefty="true"] .cc-hud-top { grid-column: 3; }
  .cc-crowd { text-align: center; }
  .cc-swap, .cc-champ { width: 100%; justify-content: center; }
}
`;
