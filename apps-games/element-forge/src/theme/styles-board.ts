/** The board, the tiles, the merge animations and the sparks. */
export const boardCss = `
.ef-board { --gap: clamp(6px, 2.2vw, 10px); position: relative; width: var(--board-size, min(100%, 560px)); aspect-ratio: 1; margin: 0 auto; padding: var(--gap); border-radius: 20px; border: 2px solid var(--wg-color-border); background: linear-gradient(160deg, #2e2724, #221c1a); box-shadow: var(--wg-shadow-raised), inset 0 0 24px rgba(255, 122, 69, 0.12); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: grab; }
.ef-board__slots { position: absolute; inset: var(--gap); display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(4, 1fr); gap: var(--gap); }
.ef-board__slots span { border-radius: 12px; background: rgba(0, 0, 0, 0.38); box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.55); }
.ef-board__tiles { position: absolute; inset: var(--gap); }
.ef-tile { position: absolute; left: 0; top: 0; width: calc((100% - 3 * var(--gap)) / 4); height: calc((100% - 3 * var(--gap)) / 4); display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 12px; color: var(--ink); background: radial-gradient(circle at 28% 22%, rgba(255, 255, 255, 0.4), transparent 58%), var(--fill); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.38), inset 0 0 0 2px rgba(255, 255, 255, 0.2); transform: translate(calc(var(--c) * (100% + var(--gap))), calc(var(--r) * (100% + var(--gap)))); transition: transform 120ms cubic-bezier(0.2, 0.7, 0.2, 1), opacity 80ms linear 110ms; z-index: 2; pointer-events: none; }
.ef-tile .ef-art { width: 84%; height: 84%; display: block; object-fit: contain; }
.ef-board[data-names="true"] .ef-tile .ef-art { width: 68%; height: 68%; margin-top: -8px; }
.ef-tile__name { position: absolute; left: 3px; right: 3px; bottom: 3px; padding: 1px 2px; border-radius: 6px; background: var(--fill); color: var(--ink); font-size: 11px; font-weight: 800; line-height: 1.15; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ef-tile[data-absorbed="true"] { opacity: 0; z-index: 1; }
.ef-tile[data-entrance="spawn"] { animation: ef-spawn 200ms 110ms cubic-bezier(0.2, 0.9, 0.3, 1.05) backwards; }
.ef-tile[data-entrance="merge"] { animation: ef-merge 340ms 100ms ease-out backwards; z-index: 3; }
.ef-tile[data-entrance="catalyst-merge"] { animation: ef-merge-catalyst 480ms 100ms ease-out backwards; z-index: 3; }
.ef-tile[data-entrance="restore"] { animation: ef-restore 160ms ease-out backwards; }
.ef-tile[data-tier="catalyst"]::after { content: ""; position: absolute; inset: -3px; border-radius: 15px; border: 3px solid var(--wg-color-focus); animation: ef-halo 1.5s ease-in-out infinite; }
.ef-tile[data-tier="catalyst"] { box-shadow: 0 0 18px 4px rgba(255, 190, 110, 0.6), 0 3px 0 rgba(0, 0, 0, 0.38); }
.ef-burst { position: absolute; left: 0; top: 0; width: calc((100% - 3 * var(--gap)) / 4); height: calc((100% - 3 * var(--gap)) / 4); transform: translate(calc(var(--c) * (100% + var(--gap))), calc(var(--r) * (100% + var(--gap)))); pointer-events: none; z-index: 6; }
.ef-burst i { position: absolute; left: 50%; top: 50%; width: 7px; height: 7px; margin: -3.5px; border-radius: 50%; background: #ffb14a; box-shadow: 0 0 8px #ff7a45; opacity: 0; animation: ef-spark 560ms 110ms ease-out both; }
.ef-burst__ring { position: absolute; inset: 0; border-radius: 14px; border: 3px solid rgba(255, 214, 150, 0.95); opacity: 0; animation: ef-ring 440ms 110ms ease-out both; }
.ef-burst[data-catalyst="true"] i { background: #8fd3ff; box-shadow: 0 0 8px #2e9be8; }
.ef-burst[data-catalyst="true"] .ef-burst__ring { border-color: #8fd3ff; }
.ef-app[data-reduced="true"] .ef-tile[data-absorbed="true"], .ef-app[data-reduced="true"] .ef-burst { display: none; }
@keyframes ef-spawn { from { scale: 0.2; opacity: 0; } to { scale: 1; opacity: 1; } }
@keyframes ef-merge { 0% { scale: 0.5; opacity: 0; filter: brightness(2); } 45% { scale: 1.2; opacity: 1; filter: brightness(1.5); } 100% { scale: 1; filter: brightness(1); } }
@keyframes ef-merge-catalyst { 0% { scale: 0.3; opacity: 0; filter: brightness(2.4) hue-rotate(-30deg); } 40% { scale: 1.35; opacity: 1; filter: brightness(1.8); } 70% { scale: 0.95; } 100% { scale: 1; filter: brightness(1); } }
@keyframes ef-restore { from { opacity: 0; scale: 0.9; } to { opacity: 1; scale: 1; } }
@keyframes ef-halo { 0%, 100% { opacity: 0.45; scale: 1; } 50% { opacity: 1; scale: 1.04; } }
@keyframes ef-spark { 0% { opacity: 1; transform: rotate(var(--a)) translateY(0) scale(1); } 100% { opacity: 0; transform: rotate(var(--a)) translateY(calc(var(--dist) * -1)) scale(0.3); } }
@keyframes ef-ring { 0% { opacity: 0.95; scale: 0.7; } 100% { opacity: 0; scale: 1.55; } }
`;
