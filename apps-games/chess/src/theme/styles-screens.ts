export const screenCss = `
.ch-screen { padding-bottom: calc(var(--ch-screen-safe-bottom, env(safe-area-inset-bottom, 0px)) + 24px); }
.ch-app-nav { position: relative; z-index: 2; flex: 0 0 auto; width: 100%; padding: 6px max(8px, env(safe-area-inset-right, 0px)) calc(6px + var(--ch-safe-area-bottom, env(safe-area-inset-bottom, 0px))) max(8px, env(safe-area-inset-left, 0px)); border-top: 1px solid var(--wg-color-border); background: rgba(var(--ch-ground-rgb, 23, 21, 58), 0.96); box-shadow: 0 -10px 24px rgba(var(--ch-shadow-rgb, 6, 5, 24), 0.28); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.ch-app-nav-items { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; width: min(100%, 620px); margin-inline: auto; }
.ch-app-nav-item { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 44px; min-height: 48px; padding: 3px 2px; border: 0; border-radius: var(--wg-radius-md); background: transparent; color: var(--wg-color-text-muted); font: inherit; font-size: 0.68rem; line-height: 1.1; text-align: center; cursor: pointer; transition: color 150ms ease, background 150ms ease; }
.ch-app-nav-item span { overflow: hidden; max-width: 100%; text-overflow: ellipsis; white-space: nowrap; }
.ch-app-nav-item:hover, .ch-app-nav-item:focus-visible, .ch-app-nav-item[aria-current="page"] { color: var(--wg-color-accent); }
.ch-app-nav-item[aria-current="page"] { background: rgba(var(--ch-accent-rgb, 242, 169, 59), 0.1); }
.ch-home { display: flex; flex-direction: column; gap: 0; min-height: 100%; width: min(100%, 620px); margin-inline: auto; padding-top: calc(env(safe-area-inset-top, 0px) + 12px); padding-inline: max(16px, env(safe-area-inset-left, 0px)) max(16px, env(safe-area-inset-right, 0px)); background-color: var(--wg-color-background); background-image: radial-gradient(ellipse at 50% 8%, rgba(var(--ch-accent-rgb, 242, 169, 59), 0.1), transparent 58%); background-repeat: no-repeat; }
.ch-home-hero { display: flex; flex-direction: column; align-items: center; gap: 8px; margin-top: auto; text-align: center; }
.ch-home-art { position: relative; isolation: isolate; width: 100%; height: clamp(142px, 22vh, 188px); overflow: hidden; border: 1px solid var(--ch-gold); border-radius: 20px; background: var(--wg-color-surface); box-shadow: 0 16px 36px rgba(var(--ch-shadow-rgb, 6, 5, 24), 0.48); }
.ch-home-art[data-art-kind="painted"] .ch-home-art-image, .ch-home-art[data-art-kind="painted"] .ch-home-art-image img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 62%; }
.ch-home-art[data-art-kind="board"] { display: grid; place-items: center; background-color: var(--wg-color-background); background-image: radial-gradient(circle at 50% 50%, rgba(var(--ch-accent-rgb, 242, 169, 59), 0.12), transparent 70%); }
.ch-home-mini-board { display: block; height: calc(100% - 16px); width: auto; max-width: calc(100% - 24px); aspect-ratio: 1 / 1; border-radius: 8px; overflow: hidden; filter: drop-shadow(0 8px 14px rgba(var(--ch-shadow-rgb, 6, 5, 24), 0.4)); }
.ch-home-art[data-art-kind="painted"]::before { position: absolute; z-index: 1; inset: 0; content: ""; background: linear-gradient(180deg, rgba(var(--ch-ground-rgb, 23, 21, 58), 0.24), transparent 42%, rgba(var(--ch-ground-rgb, 23, 21, 58), 0.18)); pointer-events: none; }
.ch-home-art::after { position: absolute; z-index: 1; inset: 7px; content: ""; border: 1px solid rgba(var(--ch-accent-rgb, 242, 169, 59), 0.42); border-radius: 14px; pointer-events: none; }
.ch-home-art[data-art-kind="board"]::after { inset: 6px; border-color: rgba(var(--ch-accent-rgb, 242, 169, 59), 0.3); border-radius: 14px; }
.ch-home-heading { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 12px; }
.ch-home-emblem-wrap { display: grid; place-items: center; width: 54px; height: 54px; flex: none; border: 1px solid var(--ch-gold); border-radius: 50%; background: radial-gradient(circle at 35% 28%, rgba(var(--ch-accent-rgb, 242, 169, 59), 0.16), transparent 74%), var(--wg-color-surface); box-shadow: 0 8px 20px rgba(var(--ch-shadow-rgb, 6, 5, 24), 0.3); }
.ch-home-emblem { display: block; width: 44px; height: 44px; }
.ch-home-title-copy { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
.ch-home-edition { margin: 0; color: var(--wg-color-accent); font-family: var(--wg-font-display); font-size: 0.68rem; font-weight: 700; letter-spacing: calc(0.16em * var(--ch-track, 1)); line-height: 1; text-transform: uppercase; }
.ch-home .ch-brand { font-size: clamp(2rem, 7vw, 2.45rem); line-height: 1; text-align: left; }
.ch-home .ch-tagline { max-width: 360px; font-size: 0.9rem; line-height: 1.35; text-wrap: pretty; }
.ch-home-main { display: flex; flex-direction: column; gap: 10px; width: 100%; margin: 16px 0 auto; padding-top: 0; }
.ch-home .wg-btn { transition: transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease; }
.ch-home .wg-btn:active, .ch-home .ch-daily-btn:active { transform: translateY(1px) scale(0.985); }
.ch-home .ch-home-play, .ch-home .ch-home-continue { min-height: 60px; }
.ch-home .ch-home-online { display: flex; align-items: center; justify-content: flex-start; gap: 12px; min-height: 52px; padding-inline: 16px; text-align: left; }
.ch-home .ch-home-online > span { flex: 1; }
.ch-home-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ch-home-pair .wg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 52px; padding-inline: 8px; font-size: calc(0.76rem * var(--ch-btn-scale, 1)); letter-spacing: calc(0.05em * var(--ch-track, 1)); }
.ch-daily-btn { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: var(--wg-radius-md); }
.ch-daily-btn .wg-card { display: flex; flex-direction: column; gap: 6px; min-height: 88px; padding: 12px 14px; border-color: var(--ch-gold); background: linear-gradient(115deg, var(--wg-color-surface-raised), var(--wg-color-surface)); box-shadow: 0 10px 28px rgba(var(--ch-shadow-rgb, 6, 5, 24), 0.28); }
.ch-daily-inner { display: flex; flex-direction: row; align-items: center; gap: 12px; width: 100%; min-width: 0; }
.ch-daily-medallion { display: grid; place-items: center; width: 48px; height: 48px; flex: none; border: 1px solid rgba(var(--ch-accent-rgb, 242, 169, 59), 0.65); border-radius: 50%; background: radial-gradient(circle at 35% 30%, rgba(var(--ch-accent-rgb, 242, 169, 59), 0.26), transparent 72%), var(--wg-color-background); color: var(--wg-color-accent); box-shadow: inset 0 0 0 4px rgba(var(--ch-accent-rgb, 242, 169, 59), 0.08); }
.ch-daily-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 3px; }
.ch-daily-head, .ch-chapter-head { display: flex; justify-content: space-between; align-items: center; gap: var(--wg-space); }
.ch-daily-title, .ch-chapter-name { font-size: calc(0.92rem * var(--ch-head-scale, 1)); font-weight: var(--ch-head-weight, 700); font-style: var(--ch-head-style, normal); letter-spacing: calc(0.1em * var(--ch-track, 1)); text-transform: var(--ch-head-case, uppercase); }
.ch-streak-line, .ch-streak, .ch-solved-line, .ch-locked { display: flex; align-items: center; gap: 6px; margin: 0; }
.ch-daily-btn .ch-streak-line { color: var(--wg-color-accent); font-weight: 600; }
.ch-daily-btn .ch-muted { font-size: 0.8rem; }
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
.ch-app-icon-picker { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--wg-space); min-width: 0; margin: 0; padding: 0; border: 0; }
.ch-app-icon-choice { position: relative; min-height: 116px; gap: 8px; font-size: 0.82rem; }
.ch-app-icon-choice[data-selected="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); box-shadow: 0 0 0 2px var(--wg-color-accent); }
.ch-app-icon-choice:focus-within { outline: 2px solid var(--wg-color-focus); outline-offset: 2px; }
.ch-app-icon-radio { position: absolute; width: 1px; height: 1px; opacity: 0; }
.ch-visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
.ch-app-icon-preview { display: block; width: min(100%, 68px); aspect-ratio: 1; border-radius: 14px; object-fit: cover; }
.ch-app-icon-error { margin: 0; color: var(--wg-color-danger); }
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
  .ch-app-icon-picker { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .ch-puzzle-grid { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  .ch-screen:not(.ch-game) { --ch-screen-max: 720px; }
  .ch-home { width: min(100%, 620px); padding-top: calc(env(safe-area-inset-top, 0px) + 20px); }
  .ch-home-art { height: clamp(190px, 25vh, 236px); }
  .ch-home-mini-board { height: calc(100% - 20px); }
  .ch-home-main { max-width: 520px; align-self: center; }
}
@media (max-height: 740px) {
  .ch-home { padding-top: calc(env(safe-area-inset-top, 0px) + 8px); }
  .ch-home-hero { gap: 6px; }
  .ch-home-art { height: clamp(126px, 19vh, 150px); }
  .ch-home-main { gap: 8px; }
}
@media (max-height: 640px) {
  .ch-home { padding-top: calc(env(safe-area-inset-top, 0px) + 6px); }
  .ch-home-hero { gap: 4px; }
  .ch-home-art { height: 112px; border-radius: 16px; }
  .ch-home-heading { gap: 8px; margin-top: 8px; }
  .ch-home-emblem-wrap { width: 46px; height: 46px; }
  .ch-home-emblem { width: 38px; height: 38px; }
  .ch-home .ch-brand { font-size: 1.85rem; }
  .ch-home .ch-tagline { font-size: 0.82rem; line-height: 1.25; }
  .ch-home-main { margin-top: 10px; gap: 6px; }
  .ch-home .ch-home-play, .ch-home .ch-home-continue { min-height: 52px; }
  .ch-home .ch-home-online { min-height: 46px; }
  .ch-home-pair .wg-btn { min-height: 44px; }
  .ch-daily-btn .wg-card { min-height: 76px; padding-block: 8px; }
  .ch-daily-medallion { width: 42px; height: 42px; }
}
`;
