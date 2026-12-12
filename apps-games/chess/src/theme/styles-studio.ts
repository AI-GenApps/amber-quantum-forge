export const studioCss = `
.ch-app[data-app-design="studio"] .ch-screen { color: var(--wg-color-text); }
.ch-app[data-app-design="studio"] .ch-backdrop { display: none; }
.ch-app[data-app-design="studio"] .ch-studio-home { --studio-rule: var(--wg-color-border); display: flex; flex-direction: column; width: min(100%, 620px); min-height: 100%; margin-inline: auto; padding: calc(env(safe-area-inset-top, 0px) + 10px) max(18px, env(safe-area-inset-left, 0px)) calc(env(safe-area-inset-bottom, 0px) + 10px) max(18px, env(safe-area-inset-right, 0px)); background: var(--wg-color-background); font-family: var(--wg-font-body); }
.ch-app[data-app-design="studio"] .studio-topbar { display: flex; align-items: center; justify-content: space-between; min-height: 48px; border-bottom: 1px solid var(--studio-rule); }
.ch-app[data-app-design="studio"] .studio-wordmark { display: flex; align-items: center; gap: 8px; color: var(--wg-color-text); font-size: 0.82rem; font-weight: 750; letter-spacing: -0.02em; }
.ch-app[data-app-design="studio"] .studio-wordmark-index { display: grid; place-items: center; width: 25px; height: 25px; border: 1px solid var(--wg-color-border); color: var(--wg-color-accent); font-family: var(--ch-font-mono); font-size: 0.58rem; font-weight: 700; }
.ch-app[data-app-design="studio"] .studio-wordmark-slash { color: var(--wg-color-text-muted); font-weight: 400; }
.ch-app[data-app-design="studio"] .studio-wordmark-edition { color: var(--wg-color-text-muted); font-size: 0.74rem; font-weight: 500; }
.ch-app[data-app-design="studio"] .studio-settings-button { display: grid; place-items: center; width: 44px; height: 44px; border: 1px solid var(--studio-rule); border-radius: 50%; background: transparent; color: var(--wg-color-text); cursor: pointer; }
.ch-app[data-app-design="studio"] .studio-settings-button:active { background: var(--wg-color-surface-raised); }
.ch-app[data-app-design="studio"] .studio-hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(128px, 0.82fr); align-items: center; gap: 8px; min-height: 208px; margin: 12px -18px 4px; padding-inline: 18px; overflow: hidden; }
.ch-app[data-app-design="studio"] .studio-hero-copy { position: relative; z-index: 1; min-width: 0; }
.ch-app[data-app-design="studio"] .studio-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; color: var(--wg-color-accent); font-family: var(--ch-font-mono); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.11em; }
.ch-app[data-app-design="studio"] .studio-kicker > span { color: var(--wg-color-text-muted); }
.ch-app[data-app-design="studio"] .studio-title { margin: 0; color: var(--wg-color-text); font-family: var(--wg-font-body); font-size: clamp(2.25rem, 10vw, 3.5rem); font-weight: 700; letter-spacing: -0.075em; line-height: 0.92; }
.ch-app[data-app-design="studio"] .studio-tagline { max-width: 200px; margin: 14px 0 0; color: var(--wg-color-text-muted); font-size: 0.82rem; line-height: 1.35; }
.ch-app[data-app-design="studio"] .studio-art-wrap { align-self: stretch; width: 100%; max-width: 214px; min-height: 176px; margin-left: auto; overflow: hidden; }
.ch-app[data-app-design="studio"] .studio-artwork { display: block; width: 124%; height: 100%; margin-left: -6%; overflow: visible; }
.ch-app[data-app-design="studio"] .studio-artwork text { font-family: var(--ch-font-mono); }
.ch-app[data-app-design="studio"] .studio-content { display: flex; flex-direction: column; gap: 12px; width: 100%; margin-top: 6px; }
.ch-app[data-app-design="studio"] .studio-play-button { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 60px; padding-inline: 16px; border: 0; border-radius: 5px; background: var(--wg-color-accent); box-shadow: none; color: var(--wg-color-accent-text); font-family: var(--wg-font-body); font-size: 0.98rem; font-weight: 700; letter-spacing: -0.025em; text-align: left; text-transform: none; }
.ch-app[data-app-design="studio"] .studio-play-button > span:nth-child(2) { flex: 1; }
.ch-app[data-app-design="studio"] .studio-play-button .studio-play-index { font-family: var(--ch-font-mono); font-size: 0.68rem; font-weight: 600; opacity: 0.7; }
.ch-app[data-app-design="studio"] .studio-play-button:active { transform: translateY(1px); box-shadow: none; }
.ch-app[data-app-design="studio"] .studio-mode-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ch-app[data-app-design="studio"] .studio-mode { display: flex; align-items: center; gap: 9px; min-width: 0; min-height: 56px; padding: 8px 10px; border: 1px solid var(--studio-rule); border-radius: 5px; background: transparent; color: var(--wg-color-text); font: inherit; text-align: left; cursor: pointer; }
.ch-app[data-app-design="studio"] .studio-mode[data-mode="online"] { grid-column: 1 / -1; }
.ch-app[data-app-design="studio"] .studio-mode:active { background: var(--wg-color-surface-raised); }
.ch-app[data-app-design="studio"] .studio-mode-icon { display: grid; place-items: center; flex: 0 0 32px; width: 32px; height: 32px; border: 1px solid var(--studio-rule); color: var(--wg-color-accent); }
.ch-app[data-app-design="studio"] .studio-mode-label { flex: 1; min-width: 0; font-size: 0.8rem; font-weight: 600; line-height: 1.2; }
.ch-app[data-app-design="studio"] .studio-mode > .ch-icon:last-child { color: var(--wg-color-text-muted); }
.ch-app[data-app-design="studio"] .studio-daily-button { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; }
.ch-app[data-app-design="studio"] .studio-daily-button .wg-card { min-height: 82px; border: 1px solid var(--studio-rule); border-radius: 5px; background: transparent; box-shadow: none; }
.ch-app[data-app-design="studio"] .studio-daily-button .wg-card--raised { background: transparent; }
.ch-app[data-app-design="studio"] .studio-daily-inner { display: flex; align-items: center; gap: 12px; min-height: 78px; padding: 10px; }
.ch-app[data-app-design="studio"] .studio-daily-mark { display: grid; place-items: center; flex: 0 0 38px; width: 38px; height: 38px; border: 1px solid var(--studio-rule); color: var(--wg-color-accent); }
.ch-app[data-app-design="studio"] .studio-daily-copy { display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 2px; min-width: 0; }
.ch-app[data-app-design="studio"] .studio-daily-kicker { color: var(--wg-color-text-muted); font-family: var(--ch-font-mono); font-size: 0.55rem; letter-spacing: 0.08em; }
.ch-app[data-app-design="studio"] .studio-daily-title { color: var(--wg-color-text); font-size: 0.9rem; font-weight: 700; }
.ch-app[data-app-design="studio"] .studio-daily-status { color: var(--wg-color-text-muted); font-size: 0.7rem; }
.ch-app[data-app-design="studio"] .studio-daily-streak { display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 40px; color: var(--wg-color-accent); font-family: var(--ch-font-mono); }
.ch-app[data-app-design="studio"] .studio-daily-streak > span:first-child { font-size: 1.15rem; font-weight: 700; line-height: 1; }
.ch-app[data-app-design="studio"] .studio-daily-streak > span:last-child { max-width: 60px; color: var(--wg-color-text-muted); font-family: var(--wg-font-body); font-size: 0.53rem; line-height: 1.05; text-align: center; }
.ch-app[data-app-design="studio"] .studio-daily-inner > .ch-icon:last-child { color: var(--wg-color-text-muted); }
.ch-app[data-app-design="studio"] .studio-navigation { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px; margin-top: auto; padding-top: 10px; border-top: 1px solid var(--studio-rule); }
.ch-app[data-app-design="studio"] .studio-nav-item { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-width: 0; min-height: 50px; padding: 4px 0; border: 0; background: transparent; color: var(--wg-color-text-muted); font: inherit; cursor: pointer; }
.ch-app[data-app-design="studio"] .studio-nav-item span { overflow: hidden; max-width: 100%; font-size: 0.59rem; line-height: 1.1; text-overflow: ellipsis; white-space: nowrap; }
.ch-app[data-app-design="studio"] .studio-nav-item:active { color: var(--wg-color-accent); }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"], .ch-app[data-app-design="studio"] .ch-setup { padding: calc(env(safe-area-inset-top, 0px) + 14px) max(18px, env(safe-area-inset-left, 0px)) calc(env(safe-area-inset-bottom, 0px) + 24px) max(18px, env(safe-area-inset-right, 0px)); background: var(--wg-color-background); }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .ch-header, .ch-app[data-app-design="studio"] .ch-setup .ch-header { margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px solid var(--wg-color-border); }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .ch-title, .ch-app[data-app-design="studio"] .ch-setup .ch-title { font-family: var(--wg-font-body); font-size: 1.15rem; font-weight: 700; letter-spacing: -0.035em; text-transform: none; }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .ch-subtitle, .ch-app[data-app-design="studio"] .ch-setup .ch-eyebrow { margin-block: 16px 6px; color: var(--wg-color-text-muted); font-family: var(--ch-font-mono); font-size: 0.66rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .ch-group { margin-bottom: 18px; }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .wg-toggle { border-color: var(--wg-color-border); }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .ch-choice, .ch-app[data-app-design="studio"] .ch-setup .ch-side, .ch-app[data-app-design="studio"] .ch-setup .ch-time-choice { border-radius: 4px; box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"] .ch-choice[aria-checked="true"], .ch-app[data-app-design="studio"] .ch-setup .ch-side[aria-checked="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); box-shadow: inset 3px 0 var(--wg-color-accent); }
.ch-app[data-app-design="studio"] .ch-setup .ch-persona { border-radius: 5px; box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-setup .ch-persona[aria-checked="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface); box-shadow: inset 0 -3px var(--wg-color-accent); }
.ch-app[data-app-design="studio"] .ch-setup .ch-portrait { border-radius: 3px; }
.ch-app[data-app-design="studio"] .ch-setup .ch-persona-name { font-family: var(--wg-font-body); letter-spacing: -0.02em; }
.ch-app[data-app-design="studio"] .ch-setup .ch-game-start, .ch-app[data-app-design="studio"] .ch-setup .wg-btn { border-radius: 5px; box-shadow: none; text-transform: none; }
.ch-app[data-app-design="studio"] .ch-game { --ch-panel-h: 58px; background: var(--wg-color-background); }
.ch-app[data-app-design="studio"] .ch-game-grid { gap: 8px; }
.ch-app[data-app-design="studio"] .ch-game-bar { padding-bottom: 6px; border-bottom: 1px solid var(--wg-color-border); }
.ch-app[data-app-design="studio"] .ch-game-title { color: var(--wg-color-text); font-family: var(--wg-font-body); font-size: 0.82rem; font-weight: 700; letter-spacing: -0.02em; text-transform: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-board-frame { --ch-frame-pad: 3px; border: 1px solid var(--wg-color-border); border-radius: 2px; background: var(--wg-color-background); box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-board-frame > .ch-board-wrap { border: 1px solid var(--wg-color-border); border-radius: 0; }
.ch-app[data-app-design="studio"] .ch-game .ch-panel { border: 1px solid var(--wg-color-border); border-radius: 4px; background: transparent; box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-panel[data-active="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface); box-shadow: inset 3px 0 var(--wg-color-accent); }
.ch-app[data-app-design="studio"] .ch-game .ch-panel-name { font-family: var(--wg-font-body); letter-spacing: -0.02em; }
.ch-app[data-app-design="studio"] .ch-game .ch-panel-sub[data-current-turn="true"]::before { box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-moves--offline { border-inline-start-width: 2px; }
.ch-app[data-app-design="studio"] .ch-game .ch-moves--offline .ch-move[aria-current="true"] { box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-moves-empty--offline, .ch-app[data-app-design="studio"] .ch-game .ch-tool { border-radius: 4px; box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-tool { background: transparent; }
.ch-app[data-app-design="studio"] .ch-game .ch-tool:hover:not(:disabled) { box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .ch-game-banner { border-radius: 4px; box-shadow: none; }
.ch-app[data-app-design="studio"] .ch-game .wg-btn { border-radius: 4px; box-shadow: none; text-transform: none; }
@media (min-width: 700px) {
  .ch-app[data-app-design="studio"] .ch-studio-home { padding-top: calc(env(safe-area-inset-top, 0px) + 18px); }
  .ch-app[data-app-design="studio"] .studio-hero { min-height: 246px; }
  .ch-app[data-app-design="studio"] .studio-content { max-width: 520px; align-self: center; }
  .ch-app[data-app-design="studio"] .studio-navigation { width: min(100%, 520px); align-self: center; }
}
@media (max-height: 700px) {
  .ch-app[data-app-design="studio"] .ch-studio-home { padding-top: calc(env(safe-area-inset-top, 0px) + 4px); }
  .ch-app[data-app-design="studio"] .studio-hero { min-height: 164px; margin-top: 6px; }
  .ch-app[data-app-design="studio"] .studio-title { font-size: clamp(2rem, 8vw, 2.8rem); }
  .ch-app[data-app-design="studio"] .studio-tagline { margin-top: 8px; font-size: 0.74rem; }
  .ch-app[data-app-design="studio"] .studio-content { gap: 8px; }
  .ch-app[data-app-design="studio"] .studio-mode { min-height: 50px; }
  .ch-app[data-app-design="studio"] .studio-daily-button .wg-card { min-height: 68px; }
  .ch-app[data-app-design="studio"] .studio-daily-inner { min-height: 66px; }
  .ch-app[data-app-design="studio"] .studio-navigation { padding-top: 6px; }
}
@media (max-width: 350px) {
  .ch-app[data-app-design="studio"] .ch-studio-home { padding-inline: max(14px, env(safe-area-inset-left, 0px)); }
  .ch-app[data-app-design="studio"] .studio-hero { grid-template-columns: minmax(0, 1fr) 126px; margin-inline: -14px; padding-inline: 14px; }
  .ch-app[data-app-design="studio"] .studio-title { font-size: 2.2rem; }
  .ch-app[data-app-design="studio"] .studio-mode { gap: 6px; padding-inline: 7px; }
}
`;
