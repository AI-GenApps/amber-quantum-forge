export const screenCss = `
.ch-home { justify-content: space-between; }
.ch-home-top { padding-top: calc(var(--wg-space) * 4); display: flex; flex-direction: column; gap: var(--wg-space); }
.ch-home-main { display: flex; flex-direction: column; gap: calc(var(--wg-space) * 1.2); }
.ch-home-foot { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.ch-foot-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px 2px; background: transparent; border: 0; color: var(--wg-color-text); font: inherit; font-size: 0.75rem; cursor: pointer; }
.ch-daily-btn { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.ch-daily-head, .ch-chapter-head { display: flex; justify-content: space-between; align-items: center; gap: var(--wg-space); }
.ch-daily-title, .ch-chapter-name { font-size: 1.15rem; font-weight: 700; }
.ch-streak-line, .ch-streak, .ch-solved-line, .ch-locked { display: inline-flex; align-items: center; gap: 6px; margin: 0; }
.ch-locked { color: var(--wg-color-text-muted); }
.ch-daily-top { display: flex; align-items: center; gap: calc(var(--wg-space) * 2); margin-bottom: var(--wg-space); }
.ch-chapter { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.ch-chapter:disabled { cursor: not-allowed; opacity: 0.8; }
.ch-chapter .wg-card { display: flex; flex-direction: column; gap: 6px; }
.ch-chapter-meta { color: var(--wg-color-text-muted); font-size: 0.9rem; }
.ch-puzzle-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--wg-space); }
.ch-puzzle-btn { width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px 2px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.ch-puzzle-num { font-weight: 700; font-size: 1.05rem; }
.ch-puzzle-stars .wg-star { width: 0.8em; height: 0.8em; }
.ch-medallions { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--wg-space); }
.ch-medallion { display: flex; flex-direction: column; align-items: center; padding: 6px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); }
.ch-medallion[data-earned="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); }
.ch-medallion[data-earned="false"] { opacity: 0.75; }
.ch-carousel { display: flex; gap: var(--wg-space); overflow-x: auto; padding: 4px 2px; scroll-snap-type: x mandatory; }
.ch-persona { flex: none; width: 168px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px; scroll-snap-align: center; border-radius: var(--wg-radius-lg); border: 3px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; text-align: center; cursor: pointer; }
.ch-persona[aria-checked="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); }
.ch-persona-name { font-weight: 700; }
.ch-persona-tier { color: var(--wg-color-text-muted); font-size: 0.85rem; }
.ch-persona-line { font-size: 0.85rem; }
.ch-portrait { border-radius: var(--wg-radius-md); overflow: hidden; }
.ch-portrait-fallback { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; border-radius: var(--wg-radius-md); }
.ch-portrait-initial { font-size: 3rem; font-weight: 800; color: var(--ch-parchment); }
.ch-avatar { flex: none; width: 36px; height: 48px; overflow: hidden; border-radius: var(--wg-radius-md); }
.ch-avatar img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.ch-avatar .ch-portrait-initial { font-size: 1.25rem; }
.ch-avatar-large { width: 72px; height: 96px; margin: 0 auto; }
.ch-avatar-large .ch-portrait-initial { font-size: 2rem; }
.ch-sides, .ch-picker { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--wg-space); }
.ch-picker { grid-template-columns: repeat(2, 1fr); }
.ch-side, .ch-choice { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.ch-side[aria-checked="true"], .ch-choice[aria-checked="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); }
.ch-choice:disabled { cursor: not-allowed; opacity: 0.7; }
.ch-howto-nav { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
.ch-howto-tab { min-height: var(--ch-hit); border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-weight: 700; cursor: pointer; }
.ch-howto-tab[aria-current="page"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); }
.ch-diagram { margin: var(--wg-space) auto; touch-action: auto; }
.ch-guided { display: flex; flex-direction: column; gap: var(--wg-space); }
.ch-flourish, .ch-solved { transform-origin: center; }
.ch-boot { align-items: center; justify-content: center; text-align: center; min-height: 100vh; }
`;
