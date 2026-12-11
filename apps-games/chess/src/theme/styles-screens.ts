export const screenCss = `
.ch-screen { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 24px); }
.ch-home { gap: 18px; }
.ch-home-hero { display: flex; flex-direction: column; align-items: center; gap: 6px; padding-top: 8px; text-align: center; }
.ch-emblem { width: clamp(116px, 32vw, 164px); height: auto; aspect-ratio: 1 / 1; filter: drop-shadow(0 10px 24px rgba(var(--ch-accent-rgb, 242, 169, 59), 0.25)); }
.ch-home-main { display: flex; flex-direction: column; gap: 12px; margin-block: auto; }
.ch-home-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ch-home-pair .wg-btn { padding: 0 10px; gap: 8px; display: inline-flex; align-items: center; justify-content: center; font-size: calc(0.8rem * var(--ch-btn-scale, 1)); }
.ch-home-foot { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; margin-top: auto; padding: 6px 4px; border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); background: rgba(var(--ch-ground-rgb, 23, 21, 58), 0.92); box-shadow: 0 -10px 24px rgba(var(--ch-ground-rgb, 23, 21, 58), 0.6); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
.ch-home .ch-backdrop::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(var(--ch-ground-rgb, 23, 21, 58), 0) 0%, rgba(var(--ch-ground-rgb, 23, 21, 58), 0) 38%, rgba(var(--ch-ground-rgb, 23, 21, 58), 0.72) 70%, rgba(var(--ch-ground-rgb, 23, 21, 58), 0.94) 100%); }
.ch-foot-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px 2px; background: transparent; border: 0; color: var(--wg-color-text-muted); font: inherit; font-size: 0.72rem; font-weight: 500; text-align: center; line-height: 1.15; cursor: pointer; }
.ch-foot-btn:hover { color: var(--wg-color-text); }
.ch-daily-btn { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: var(--wg-radius-md); }
.ch-daily-btn .wg-card { display: flex; flex-direction: column; gap: 6px; border-color: var(--ch-gold); background: linear-gradient(135deg, var(--wg-color-surface-raised), var(--wg-color-surface)); }
.ch-daily-head, .ch-chapter-head { display: flex; justify-content: space-between; align-items: center; gap: var(--wg-space); }
.ch-daily-title, .ch-chapter-name { font-size: calc(1rem * var(--ch-head-scale, 1)); font-weight: var(--ch-head-weight, 700); font-style: var(--ch-head-style, normal); letter-spacing: calc(0.1em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); }
.ch-streak-line, .ch-streak, .ch-solved-line, .ch-locked { display: flex; align-items: center; gap: 6px; margin: 0; }
.ch-daily-btn .ch-streak-line { color: var(--wg-color-accent); font-weight: 600; }
.ch-locked { color: var(--wg-color-text-muted); }
.ch-daily-top { display: flex; align-items: center; gap: calc(var(--wg-space) * 2); margin-bottom: var(--wg-space); }
.ch-chapter { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: var(--wg-radius-md); }
.ch-chapter:disabled { cursor: not-allowed; opacity: 0.8; }
.ch-chapter .wg-card { display: flex; flex-direction: column; gap: 6px; }
.ch-chapter-meta { color: var(--wg-color-text-muted); font-size: 0.9rem; }
.ch-puzzle-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--wg-space); }
.ch-puzzle-btn { width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 56px; padding: 6px 2px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.ch-puzzle-num { font-weight: 700; font-size: 1rem; font-family: var(--ch-font-mono); }
.ch-puzzle-stars .wg-star { width: 0.8em; height: 0.8em; }
.ch-medallions { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--wg-space); }
.ch-medallion { display: flex; flex-direction: column; align-items: center; padding: 8px 6px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); }
.ch-medallion[data-earned="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); }
.ch-medallion[data-earned="false"] { opacity: 0.75; }
.ch-medallion-name { font-weight: 700; letter-spacing: calc(0.08em * var(--ch-track, 1)); }
.ch-carousel { display: flex; gap: var(--wg-space); overflow-x: auto; padding: 8px 6px 14px; scroll-snap-type: x mandatory; scrollbar-width: thin; }
.ch-persona { flex: none; width: 168px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px; scroll-snap-align: center; border-radius: var(--wg-radius-lg); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; text-align: center; cursor: pointer; }
.ch-persona[aria-checked="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); box-shadow: 0 0 0 2px var(--wg-color-accent), 0 12px 28px rgba(var(--ch-shadow-rgb, 6, 5, 24), var(--ch-shadow-card, 0.5)); }
.ch-persona-name { font-weight: 700; letter-spacing: calc(0.06em * var(--ch-track, 1)); }
.ch-persona-tier { color: var(--wg-color-accent); font-size: 0.8rem; font-weight: 600; }
.ch-persona-line { font-size: 0.82rem; color: var(--wg-color-text-muted); }
.ch-portrait { display: block; width: 96px; height: 128px; border-radius: var(--wg-radius-md); overflow: hidden; }
.ch-portrait-fallback { display: block; width: 100%; height: 100%; }
.ch-avatar { flex: none; width: 40px; height: 40px; overflow: hidden; border-radius: 50%; border: 2px solid var(--ch-gold); background: var(--ch-indigo); }
.ch-avatar > * { display: block; width: 100%; height: 100%; }
.ch-avatar img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.ch-avatar .ch-art-svg { width: 100%; height: 100%; }
.ch-avatar-large { width: 88px; height: 88px; margin: 0 auto; }
.ch-sides, .ch-picker { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--wg-space); }
.ch-picker { grid-template-columns: repeat(2, 1fr); }
.ch-side, .ch-choice { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 52px; padding: 6px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-weight: 600; cursor: pointer; }
.ch-side[aria-checked="true"], .ch-choice[aria-checked="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); box-shadow: 0 0 0 2px var(--wg-color-accent); }
.ch-choice:disabled { cursor: not-allowed; opacity: 0.7; }
.ch-swatch { display: block; width: 52px; height: 30px; border-radius: 6px; overflow: hidden; border: 1px solid var(--wg-color-border); background: var(--wg-color-surface-raised); }
.ch-swatch svg { display: block; width: 100%; height: 100%; }
.ch-howto-nav { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
.ch-howto-tab { min-height: var(--ch-hit); border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-weight: 700; cursor: pointer; }
.ch-howto-tab[aria-current="page"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); color: var(--wg-color-accent); }
.ch-diagram { margin: var(--wg-space) auto; touch-action: auto; }
.ch-guided { display: flex; flex-direction: column; gap: var(--wg-space); }
.ch-flourish, .ch-solved { transform-origin: center; }
.ch-boot { align-items: center; justify-content: center; text-align: center; min-height: 100vh; }
.ch-setup { --ch-screen-max: 760px; gap: 14px; }
.ch-puzzle .ch-board-frame { --ch-board-size: min(100%, 560px, max(300px, calc(100dvh - 300px))); }
.ch-onboarding .ch-board-frame, .ch-replay .ch-board-frame { --ch-board-size: min(100%, 560px, max(300px, calc(100dvh - 330px))); }
@media (min-width: 700px) {
  .ch-carousel { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); overflow: visible; }
  .ch-persona { width: auto; }
  .ch-picker { grid-template-columns: repeat(4, 1fr); }
  .ch-puzzle-grid { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  .ch-screen:not(.ch-game) { --ch-screen-max: 720px; }
}
`;
