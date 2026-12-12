/** Online lobby, rooms and the connection strip of the online game. */
export const onlineCss = `
.ch-lobby { gap: calc(var(--wg-space) * 1.5); padding: 0 var(--ch-gutter) calc(var(--wg-space) * 3); }
.ch-lobby-profile { display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); }
.ch-lobby-name { margin: 0; overflow-wrap: anywhere; }
.ch-quick-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ch-quick { min-height: 64px; font-family: var(--ch-font-mono); font-size: 1.15rem; }
.ch-quick:disabled { opacity: 0.5; }
.ch-join-row { display: flex; gap: 8px; align-items: stretch; }
.ch-join-row .ch-field-input { flex: 1; min-width: 0; }
.ch-username-row { display: flex; align-items: center; gap: 4px; }
.ch-username-row .ch-field-input { flex: 1; min-width: 0; }
.ch-username-prefix { font-family: var(--ch-font-mono); font-size: 1rem; color: var(--wg-color-text-muted, inherit); opacity: 0.75; user-select: none; }
.ch-text-input { font-family: var(--wg-font-body); font-size: 1rem; letter-spacing: 0.04em; }
.ch-social-stack { gap: 8px; }
.ch-social { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 48px; padding: 0 16px; border-radius: var(--wg-radius-md); border: 1px solid transparent; font-family: var(--wg-font-body); font-size: 1rem; font-weight: 600; cursor: pointer; }
.ch-social:disabled { opacity: 0.55; cursor: default; }
.ch-social-apple { background: #000; color: #fff; border-color: #fff; }
.ch-social-google { background: #fff; color: #1f1f1f; border-color: #747775; }
.ch-restore { display: flex; flex-direction: column; gap: 8px; margin-top: var(--wg-space); }
.ch-error { margin: 0; color: var(--wg-color-danger); font-size: 0.9rem; }
.ch-room-code { margin: 12px 0; text-align: center; font-family: var(--ch-font-mono); font-weight: 700; font-size: 2.6rem; letter-spacing: 0.28em; color: var(--wg-color-accent); user-select: all; }
.ch-conn { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface-raised); font-size: 0.85rem; }
.ch-conn[data-conn="reconnecting"], .ch-conn[data-conn="polling"] { border-color: var(--wg-color-danger); }
.ch-conn[data-conn="opponent-gone"] { border-color: var(--wg-color-accent); }
.ch-conn-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--wg-color-accent); flex: none; animation: ch-pulse 1.2s ease-in-out infinite; }
.ch-conn[data-conn="reconnecting"] .ch-conn-dot, .ch-conn[data-conn="polling"] .ch-conn-dot { background: var(--wg-color-danger); }
@keyframes ch-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.ch-chat-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ch-chat-phrase { min-height: 52px; text-align: center; }
.ch-board-loading { background: var(--wg-color-surface); opacity: 0.6; }
.ch-online-game .ch-confirm-bar { flex-wrap: wrap; align-items: center; }
.ch-online-game .ch-confirm-bar .ch-note { flex: 1 1 100%; }
`;
