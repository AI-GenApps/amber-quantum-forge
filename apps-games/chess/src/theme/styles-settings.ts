export const settingsCss = `
.ch-settings-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: calc(var(--wg-space) * 2); }
.ch-settings-row { width: 100%; display: flex; align-items: center; gap: 14px; min-height: 64px; padding: 10px 14px; border-radius: var(--wg-radius-md); border: 1px solid var(--wg-color-border); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; text-align: left; cursor: pointer; }
.ch-settings-row:hover { border-color: var(--wg-color-accent); }
.ch-settings-row-icon { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--wg-radius-md); background: var(--wg-color-surface-raised); color: var(--wg-color-accent); }
.ch-settings-row-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ch-settings-row-title { font-family: var(--wg-font-display); font-weight: 700; letter-spacing: calc(0.03em * var(--ch-track, 1)); }
.ch-settings-row-summary { font-size: 0.82rem; color: var(--wg-color-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ch-settings-row-chevron { flex: none; display: grid; color: var(--wg-color-text-muted); }
.ch-settings-danger { margin-top: calc(var(--wg-space) * 2); padding-top: calc(var(--wg-space) * 2); border-top: 1px solid var(--wg-color-border); }
.ch-settings-danger .ch-muted { margin: 0 0 var(--wg-space); font-size: 0.82rem; }
.ch-settings-page { display: flex; flex-direction: column; gap: var(--wg-space); min-width: 0; }
.ch-settings-version { text-align: center; margin: var(--wg-space) 0 0; font-size: 0.82rem; }
@media (min-width: 700px) {
  .ch-settings-row { min-height: 72px; }
}
`;
