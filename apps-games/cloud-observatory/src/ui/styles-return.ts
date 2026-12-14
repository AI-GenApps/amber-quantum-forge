export const returnCss = `
.co-title { padding: 0; gap: 0; overflow-y: auto; background: #101a33; }
.co-title__art { position: relative; flex: 1 0 176px; overflow: hidden; background: #14213d; }
.co-title__art .co-art { transform: translateY(-4%); position: absolute; width: 100%; height: 245%; object-fit: cover; object-position: center top; }
.co-title__art::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(transparent 90%,#101a33 100%); }
.co-title__shade { position: absolute; inset: 0; background: linear-gradient(transparent 46%, #46608866 65%, #101a33 97%); }
.co-rooftop { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
.co-title .co-rooftop { max-width: 760px; margin-inline: auto; }
.co-title__body { width: min(100%, 472px); margin-inline: auto; display: flex; flex-direction: column; gap: 14px; padding: 0 16px calc(env(safe-area-inset-bottom, 0px) + 32px); text-align: center; }
.co-title__name { font-size: 3rem; line-height: 1; color: var(--co-gold-light); text-wrap: balance; text-shadow: 0 3px 14px #050818; overflow-wrap: anywhere; }
.co-title__tag { text-wrap: balance; color: var(--wg-color-text); font-size: 1rem; }
.co-title__actions { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(9rem,100%),1fr)); margin-top: 6px; }
.co-title__actions button { padding: 4px 10px; overflow-wrap: anywhere; }
.co-title__actions .wg-btn--primary { grid-column: 1/-1; min-height: 54px; background: linear-gradient(#f5d490,#dda947); border-color: #ffdd95; box-shadow: inset 0 -3px #8b5a2e47,0 6px 24px #02051040; }
.co-title__actions .wg-btn--ghost { grid-column: 1/-1; }
.co-title__actions .wg-btn--secondary { background: #192846; }
@media (max-height: 680px) {
  .co-title__body { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 12px); gap: 8px; }
  .co-title__name { font-size: 2.25rem; }
}
.co-settings { width: min(100%, 560px); margin-inline: auto; }
.co-settings section .wg-btn { flex: 1; font-family: var(--wg-font-body); font-weight: 700; }
.co-return.wg-sheet { text-align: center; background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); padding: 18px; }
.co-return .wg-sheet__title { font-size: 2rem; color: var(--co-gold-light); }
.co-return__letter { position: relative; isolation: isolate; display: flex; align-items: center; min-height: 118px; margin: 4px 0; padding: 12px 12px 12px 41%; border-radius: 12px; text-align: left; background: linear-gradient(125deg,#335079,#101a33 62%); overflow: hidden; }
.co-return__letter .co-rooftop { width: 44%; left: -3%; z-index: -1; }
.co-return__note { font-family: var(--wg-font-display); font-size: 1.25rem; line-height: 1.14; color: #fff3da; overflow-wrap: anywhere; }
.co-return__note span { display:block; font-size: 1.125rem; color: #f2ce90; margin-top: 6px; }
.co-return__amount { font-size: 2rem; color: var(--co-gold-light); font-variant-numeric: tabular-nums; overflow-wrap:anywhere; }
.co-return__details { font-size: 0.875rem; color: var(--wg-color-text-muted); text-wrap: balance; }
.co-return__trail { position:absolute; width: 24%; height: 2px; left: 0; top: 0; background: linear-gradient(90deg, transparent, #ffdb8d); transform-origin: left center; animation: co-streak 900ms ease-out both; }
@keyframes co-streak { from { transform: translate(-100%, 0) rotate(25deg); opacity: 0; } 40% { opacity:1; } to { transform: translate(115%, 48px) rotate(25deg); opacity: 0; } }
.co-reduced .co-return__trail { display: none; }
.co-return button { white-space: normal; padding: 8px; overflow-wrap: anywhere; }
.co-return .co-stack { gap: 10px; }
.co-row[data-suggested] { border-color: var(--co-gold-light); }
.co-return__pick { color: var(--co-gold-light); font-size: 0.875rem; }
@media (max-height: 620px), (max-width: 360px) {
  .co-return.wg-sheet { padding: 12px; }
  .co-return__letter { min-height: 0; }
  .co-return .co-stack { gap: 6px; }
  .co-return__note { font-size: 1.125rem; }
}
`;
