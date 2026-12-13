export const boardCss = `
:root { --mt-board: #243540; --mt-cell: #2F4552; --mt-fx: #F6D365; --mt-ice-fx: #BFE3F2; }
html[data-contrast="true"] { --mt-board: #1c1c1c; --mt-cell: #3a3a3a; }
.mt-play { position: relative; display: grid; place-items: center; width: 100%; height: 100%; }
.mt-board { position: relative; width: min(100%, 640px); aspect-ratio: 1; border-radius: 16px; background: var(--mt-board); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; box-shadow: var(--wg-shadow-raised); }
.mt-board--mini { width: 100%; border-radius: 10px; box-shadow: none; }
.mt-cells, .mt-tiles, .mt-effects { position: absolute; inset: 2.5%; }
.mt-cells { display: grid; grid-template-columns: repeat(var(--n), 1fr); grid-template-rows: repeat(var(--n), 1fr); }
.mt-cell { margin: 4%; border-radius: 18%; background: var(--mt-cell); display: grid; place-items: center; }
.mt-cell--stone { background: linear-gradient(145deg, #8A99A1, #55646D); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.28), inset 3px 3px 0 rgba(255, 255, 255, 0.18); }
.mt-cell--ice { background: repeating-linear-gradient(135deg, #E4F6FC 0 9px, #A9DAEE 9px 18px); box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.7); }
.mt-cell--lock { background: #5A4818; color: var(--wg-color-star-on, #F6D365); box-shadow: inset 0 0 0 3px #F6D365; }
.mt-cell--lock .mt-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.mt-glyph { width: 62%; height: 62%; }
.mt-tile { position: absolute; left: 0; top: 0; width: calc(100% / var(--n)); height: calc(100% / var(--n)); transform: translate(calc(var(--c) * 100%), calc(var(--r) * 100%)); transition: transform 130ms cubic-bezier(0.2, 0.8, 0.3, 1); container-type: size; will-change: transform; }
.mt-face { position: absolute; inset: 4%; border-radius: 18%; display: grid; place-items: center; font-family: var(--wg-font-display); font-weight: 800; box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18), 0 2px 0 rgba(0, 0, 0, 0.25); }
.mt-num { font-size: 46cqw; line-height: 1; }
.mt-face[data-tier="10"] .mt-num, .mt-face[data-tier="11"] .mt-num, .mt-face[data-tier="12"] .mt-num { font-size: 36cqw; }
.mt-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.mt-glyph { width: 62%; height: 62%; }
.mt-tile--ghost { opacity: 0; transition: transform 130ms cubic-bezier(0.2, 0.8, 0.3, 1), opacity 0s linear 130ms; }
.mt-tile--spawn .mt-face { animation: mt-spawn 200ms ease-out 120ms backwards; }
.mt-tile--merge .mt-face { animation: mt-pop 260ms ease-out 110ms backwards; }
@keyframes mt-spawn { from { transform: scale(0.35); opacity: 0; } }
@keyframes mt-pop { 0% { transform: scale(0.6); opacity: 0; } 55% { transform: scale(1.16); opacity: 1; } 100% { transform: scale(1); } }
.mt-fx { position: absolute; left: 0; top: 0; width: calc(100% / var(--n)); height: calc(100% / var(--n)); transform: translate(calc(var(--c) * 100%), calc(var(--r) * 100%)); pointer-events: none; }
.mt-fx__ring { position: absolute; inset: 12%; border-radius: 50%; border: 3px solid var(--mt-fx); animation: mt-ring 560ms ease-out 100ms both; }
.mt-fx__sparks { position: absolute; left: 50%; top: 50%; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 50%; background: var(--mt-fx); box-shadow: 0 -26px var(--mt-fx), 22px -13px var(--mt-fx), 22px 13px var(--mt-fx), 0 26px var(--mt-fx), -22px 13px var(--mt-fx), -22px -13px var(--mt-fx); animation: mt-spark 640ms ease-out 100ms both; }
.mt-fx--big .mt-fx__ring { border-width: 5px; animation-name: mt-ring-big; }
.mt-fx--big .mt-fx__sparks { width: 10px; height: 10px; margin: -5px 0 0 -5px; animation-name: mt-spark-big; }
.mt-fx--ice { --mt-fx: var(--mt-ice-fx); }
.mt-fx--ice .mt-fx__sparks { border-radius: 2px; transform: rotate(45deg); }
.mt-fx--lock .mt-fx__ring { border-style: double; }
@keyframes mt-ring { from { transform: scale(0.4); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
@keyframes mt-ring-big { from { transform: scale(0.4); opacity: 1; } to { transform: scale(2.1); opacity: 0; } }
@keyframes mt-spark { from { transform: scale(0.3); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
@keyframes mt-spark-big { from { transform: scale(0.3); opacity: 1; } to { transform: scale(2.2); opacity: 0; } }
html[data-palette="steady"] .mt-face[data-pattern="1"] { outline: 3px dashed currentColor; outline-offset: -7px; }
html[data-palette="steady"] .mt-face[data-pattern="2"] { outline: 3px dotted currentColor; outline-offset: -7px; }
html[data-palette="steady"] .mt-face[data-pattern="3"] { outline: 4px double currentColor; outline-offset: -7px; }
html[data-contrast="true"] .mt-face { box-shadow: 0 0 0 3px #fff; }
html[data-reduced="true"] .mt-tile, html[data-reduced="true"] .mt-face, html[data-reduced="true"] .mt-fx, html[data-reduced="true"] .mt-fx * { transition: none !important; animation: none !important; }
html[data-reduced="true"] .mt-fx { display: none; }
@media (prefers-reduced-motion: reduce) { .mt-tile, .mt-face, .mt-fx, .mt-fx * { transition: none !important; animation: none !important; } .mt-fx { display: none; } }
.mt-pad { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.mt-pad:focus-within { position: static; width: auto; height: auto; clip-path: none; display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.mt-pad__btn { min-height: 48px; min-width: 48px; padding: 0 12px; border-radius: 12px; border: 2px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font: inherit; }
`;
