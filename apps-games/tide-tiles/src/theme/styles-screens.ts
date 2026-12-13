export const screenCss = `
.tt-backdrop { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
.tt-backdrop .tt-art, .tt-backdrop .tt-art-svg, .tt-art-svg { display: block; width: 100%; height: 100%; object-fit: cover; }
.tt-home > :not(.tt-backdrop), .tt-boot > * { position: relative; z-index: 1; }
.tt-home { gap: 14px; }
.tt-boot { justify-content: center; align-items: center; min-height: 100dvh; }
.tt-home-head { padding-top: 8px; display: flex; flex-direction: column; gap: 6px; }
.tt-hero { display: flex; justify-content: center; }
.tt-hero .tt-art { max-height: 200px; width: auto; border-radius: 16px; }
.tt-hero-tiles { display: flex; gap: 10px; justify-content: center; }
.tt-hero-tile { width: clamp(56px, 18vw, 84px); aspect-ratio: 1; }
.tt-hero-tile:nth-child(odd) { transform: translateY(8px); }
.tt-menu { display: flex; flex-direction: column; gap: 10px; }
.tt-daily-card { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 8px 16px; border-radius: var(--wg-radius-md); border: 2px solid var(--wg-color-accent); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; text-align: left; cursor: pointer; }
.tt-daily-text { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.tt-daily-title { font-weight: 800; font-size: 1.05rem; }
.tt-daily-line { color: var(--wg-color-text-muted); font-size: 0.9rem; }
.tt-navrow { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.tt-navbtn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 60px; padding: 6px 4px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-size: 0.9rem; cursor: pointer; }
.tt-home-foot { display: flex; flex-direction: column; align-items: center; gap: 2px; margin: auto auto 0; padding: 6px 20px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); }
.tt-app .wg-card .tt-body, .tt-app .wg-card .tt-muted { margin-bottom: 12px; }
.tt-daily-top { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.tt-medallion { width: 84px; height: 84px; }
.tt-streaks { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.tt-week-row { display: flex; justify-content: space-between; gap: 8px; padding: 10px 12px; min-height: 44px; border-radius: var(--wg-radius-sm); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); }
.tt-week-score { font-weight: 700; }
.tt-find { display: flex; align-items: center; gap: 16px; padding: 12px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); }
.tt-find-glyph { width: 72px; height: 72px; flex: none; }
.tt-stat-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin: 0; }
.tt-stat-grid .tt-stat dd { margin: 0; }
.tt-settings-group { display: flex; flex-direction: column; }
.tt-settings-list { background: var(--wg-color-surface); border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); overflow: hidden; }
.tt-hint { padding: 8px 12px; font-size: 0.85rem; }
.tt-account-sync { padding: 4px 12px; }
.tt-daily-board { display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
.tt-daily-board .ao-badge { align-self: flex-start; }
.tt-row { display: block; width: 100%; min-height: 48px; padding: 0 16px; text-align: left; background: transparent; border: 0; border-bottom: 1px solid var(--wg-color-border); color: var(--wg-color-text); font: inherit; cursor: pointer; }
.tt-row--danger { color: var(--wg-color-danger); }
.tt-diagram { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 8px 0 16px; padding: 12px; border-radius: var(--wg-radius-md); background: var(--tt-board-bg); }
.tt-swatch { width: 56px; height: 56px; flex: none; }
.tt-op { font-size: 1.6rem; font-weight: 800; }
.tt-mini { display: grid; grid-template-columns: repeat(4, 56px); gap: 4px; position: relative; }
.tt-mini-cell { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 10px; background: var(--tt-slot); }
.tt-mini-cell--wet { background: var(--tt-water-deep); box-shadow: inset 0 0 0 2px #CFF3FF; }
.tt-ladder { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.tt-ladder-item { display: flex; align-items: center; gap: 8px; min-width: 0; }
.tt-ladder-item .tt-swatch { width: 44px; height: 44px; }
.tt-ladder-name { flex: 1; min-width: 0; font-size: 0.9rem; }
.tt-card-step { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 8px; min-height: 280px; }
.tt-dots { display: flex; justify-content: center; gap: 8px; }
.tt-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--wg-color-border); }
.tt-dot--on { background: var(--wg-color-accent); }
.tt-swipe-demo { min-height: 120px; }
.tt-swipe-track { position: relative; display: grid; grid-template-columns: repeat(4, 56px); gap: 4px; }
.tt-swipe-track .tt-mini-cell { background: var(--tt-slot); }
.tt-swipe-track .tt-swatch { position: absolute; left: 0; top: 0; animation: tt-glide 2.2s ease-in-out infinite; }
.tt-swipe-arrow { font-size: 2.4rem; }
@keyframes tt-glide { 0%, 20% { transform: translateX(0); } 60%, 100% { transform: translateX(180px); } }
@media (min-width: 900px) { .tt-screen { max-width: 760px; } }
`;
