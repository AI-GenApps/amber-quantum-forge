/**
 * Evaluation bar beside the board: 13 px wide, White's share grows from White's side, the label is
 * set vertically at the end of the leading side. Reduced motion drops the height transition.
 */
export const evalBarCss = `
.ch-board-row { grid-area: board; display: flex; justify-content: center; align-items: flex-start; align-self: start; gap: 5px; min-width: 0; width: 100%; }
.ch-game .ch-board-row .ch-board-frame { grid-area: auto; flex: 0 1 auto; margin: 0; --ch-board-size: min(calc(100% - 18px), max(300px, calc(100dvh - var(--ch-chrome)))); }
@media (min-width: 900px) and (min-aspect-ratio: 1/1) { .ch-game .ch-board-row .ch-board-frame { --ch-board-size: calc(100% - 18px); } }
.ch-eval { --ch-eval-white: #f6f1e4; --ch-eval-black: #1b1930; position: relative; flex: 0 0 13px; align-self: stretch; display: flex; flex-direction: column-reverse; overflow: hidden; border-radius: 6px; background: var(--ch-eval-black); border: 1px solid var(--wg-color-border); box-sizing: border-box; box-shadow: 0 4px 12px rgba(var(--ch-shadow-rgb), 0.18); }
.ch-eval[data-flipped="true"] { flex-direction: column; }
.ch-eval-white { flex: 0 0 auto; background: var(--ch-eval-white); transition: height 300ms ease-out; }
.ch-eval-label { position: absolute; inset-inline: 0; display: flex; align-items: center; gap: 4px; padding: 3px 0; writing-mode: vertical-rl; transform: rotate(180deg); font-family: var(--ch-font-mono); font-size: 0.64rem; font-weight: 700; line-height: 1; letter-spacing: 0; white-space: nowrap; font-variant-numeric: tabular-nums; pointer-events: none; transition: opacity 300ms ease-out; }
.ch-eval-depth { font-weight: 600; opacity: 0.7; font-size: 0.52rem; }
.ch-eval[data-lead="white"] .ch-eval-label { color: var(--ch-eval-black); }
.ch-eval[data-lead="black"] .ch-eval-label { color: var(--ch-eval-white); }
.ch-eval[data-lead="white"][data-flipped="false"] .ch-eval-label, .ch-eval[data-lead="black"][data-flipped="true"] .ch-eval-label { inset-block-end: 2px; }
.ch-eval[data-lead="white"][data-flipped="true"] .ch-eval-label, .ch-eval[data-lead="black"][data-flipped="false"] .ch-eval-label { inset-block-start: 2px; }
.ch-eval[data-pending="true"] .ch-eval-label { opacity: 0.6; }
.ch-eval[data-kind="unavailable"] { background: var(--wg-color-surface-raised); }
.ch-eval[data-kind="unavailable"] .ch-eval-white { display: none; }
.ch-eval[data-kind="unavailable"] .ch-eval-label { inset-block: 0; margin-block: auto; height: max-content; color: var(--wg-color-text-muted); font-weight: 600; }
@media (prefers-reduced-motion: reduce) { .ch-eval-white, .ch-eval-label { transition: none; } }
:root[data-reduced-motion="true"] .ch-eval-white, :root[data-reduced-motion="true"] .ch-eval-label { transition: none; }
`;
