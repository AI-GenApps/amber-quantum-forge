export const boardCss = `
.tt-board-wrap { width: min(100%, 600px, max(240px, calc(100dvh - 300px))); margin: 0 auto; }
.tt-board { position: relative; width: 100%; aspect-ratio: 1 / 1; padding: calc(var(--tt-gap) / 2); border-radius: 20px; background: var(--tt-board-bg); border: 2px solid var(--wg-color-border); touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; }
.tt-layer { position: absolute; inset: calc(var(--tt-gap) / 2); }
.tt-slots { position: absolute; inset: 0; display: grid; grid-template: repeat(4, 1fr) / repeat(4, 1fr); }
.tt-slot { padding: calc(var(--tt-gap) / 2); }
.tt-slot-face { width: 100%; height: 100%; border-radius: 12px; background: var(--tt-slot); }
.tt-tiles, .tt-fx { position: absolute; inset: 0; pointer-events: none; }
.tt-water { position: absolute; left: 0; right: 0; bottom: 0; height: calc(var(--tide) / var(--rows) * 100%); pointer-events: none; transition: height 420ms cubic-bezier(0.65, 0, 0.35, 1), opacity 300ms; color: var(--tt-water-top); overflow: hidden; border-radius: 0 0 14px 14px; }
.tt-water[data-tide="0"] { opacity: 0; }
.tt-water-fill { position: absolute; left: 0; right: 0; top: 15px; bottom: 0; border-radius: 0 0 14px 14px; background: linear-gradient(var(--tt-water-top), var(--tt-water-deep)); }
.tt-wave { position: absolute; left: -4%; top: -1px; width: 108%; height: 16px; animation: tt-drift 2.6s ease-in-out infinite alternate; }
.tt-water--rise .tt-water-fill { animation: tt-rise 700ms ease-out; }
.tt-water--recede .tt-water-fill { animation: tt-ebb 700ms ease-out; }
.tt-tile { position: absolute; left: 0; top: 0; width: 25%; height: 25%; padding: calc(var(--tt-gap) / 2); transform: translate(calc(var(--c) * 100%), calc(var(--r) * 100%)); transition: transform var(--tt-slide) cubic-bezier(0.2, 0.8, 0.3, 1); will-change: transform; }
.tt-tile-body { position: relative; width: 100%; height: 100%; display: grid; place-items: center; border-radius: 12px; background: var(--tt-bg); box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.5), 0 3px 0 rgba(0, 0, 0, 0.25); overflow: hidden; }
.tt-glyph { width: 74%; height: 74%; display: block; }
.tt-art { width: 100%; height: 100%; object-fit: cover; display: block; }
.tt-tile-num { position: absolute; right: 4%; bottom: 3%; padding: 0 4px; border-radius: 6px; background: var(--tt-bg); color: inherit; font: 800 clamp(11px, 3.6vmin, 17px) / 1.2 var(--wg-font-display); }
.tt-tile--ghost { z-index: 1; }
.tt-tile--merged { z-index: 2; }
.tt-tile--merged .tt-tile-body { animation: tt-pop 280ms ease-out var(--tt-slide) backwards; }
.tt-tile--spawn .tt-tile-body { animation: tt-spawn 220ms ease-out var(--tt-slide) backwards; }
.tt-tile--frozen .tt-tile-body { box-shadow: inset 0 0 0 3px #CFF3FF, 0 3px 0 rgba(0, 0, 0, 0.25); filter: saturate(0.8); }
.tt-tile--frozen .tt-tile-body::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.34) 0 3px, transparent 3px 10px); pointer-events: none; }
.tt-burst { position: absolute; left: 0; top: 0; width: 25%; height: 25%; transform: translate(calc(var(--c) * 100%), calc(var(--r) * 100%)); pointer-events: none; z-index: 3; }
.tt-burst i { position: absolute; left: 50%; top: 50%; width: calc(var(--tt-gap) * 1.1); height: calc(var(--tt-gap) * 1.1); margin: calc(var(--tt-gap) * -0.55) 0 0 calc(var(--tt-gap) * -0.55); border-radius: 50%; background: var(--tt-bg); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.85); opacity: 0; animation: tt-bubble 620ms ease-out var(--tt-slide) forwards; }
.tt-burst-ring { position: absolute; inset: 14%; border-radius: 50%; border: 3px solid rgba(255, 255, 255, 0.9); opacity: 0; animation: tt-ring 520ms ease-out var(--tt-slide) forwards; }
.tt-burst--big .tt-burst-ring { border-color: #FFD66B; border-width: 5px; animation-name: tt-ring-big; }
.tt-sweep { position: absolute; top: 0; bottom: 0; left: 0; width: 38%; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.38), transparent); transform: translateX(-110%); animation: tt-sweep 760ms ease-out forwards; z-index: 4; }
.tt-pad { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
.tt-pad:focus-within { position: static; width: auto; height: auto; overflow: visible; clip: auto; display: flex; justify-content: center; gap: 8px; }
.tt-pad-btn { min-width: 48px; min-height: 48px; border-radius: 12px; border: 1px solid var(--wg-color-border); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font-size: 1.3rem; cursor: pointer; }
@keyframes tt-pop { 0% { opacity: 0; transform: scale(0.6); } 60% { opacity: 1; transform: scale(1.16); } 100% { opacity: 1; transform: scale(1); } }
@keyframes tt-spawn { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: scale(1); } }
@keyframes tt-bubble { 0% { opacity: 0.95; transform: rotate(var(--a)) translateY(0) scale(1); } 100% { opacity: 0; transform: rotate(var(--a)) translateY(calc(var(--tt-gap) * -4.2 * var(--d))) scale(0.4); } }
@keyframes tt-ring { 0% { opacity: 0.9; transform: scale(0.6); } 100% { opacity: 0; transform: scale(1.5); } }
@keyframes tt-ring-big { 0% { opacity: 1; transform: scale(0.6); } 100% { opacity: 0; transform: scale(2.1); } }
@keyframes tt-sweep { from { transform: translateX(-110%); } to { transform: translateX(300%); } }
@keyframes tt-drift { from { transform: translateX(-2%); } to { transform: translateX(2%); } }
@keyframes tt-rise { 0% { filter: brightness(1.8); } 100% { filter: brightness(1); } }
@keyframes tt-ebb { 0% { filter: brightness(0.6); } 100% { filter: brightness(1); } }
:root[data-reduced-motion="true"] .tt-tile { transition: none; }
:root[data-reduced-motion="true"] .tt-wave { animation: none; }
@media (prefers-reduced-motion: reduce) { .tt-tile { transition: none; } .tt-wave { animation: none; } }
`;
