/** Home's top action: Continue + "+ New", or Quick Play + a gear (both Classic and Studio Home). */
export const quickstartCss = `
.ch-quick { display: flex; align-items: stretch; gap: 8px; width: 100%; }
.ch-quick .ch-quick-main { flex: 1 1 auto; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: auto; min-width: 0; min-height: 60px; text-align: left; }
.ch-quick-copy { display: flex; flex: 1 1 auto; flex-direction: column; gap: 3px; min-width: 0; }
.ch-quick-title { font-weight: 700; }
.ch-quick-sub { font-family: var(--wg-font-body); font-size: 0.8rem; font-weight: 500; letter-spacing: 0; line-height: 1.25; text-transform: none; overflow-wrap: anywhere; white-space: normal; }
.ch-quick .ch-quick-side { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: auto; min-width: 60px; min-height: 60px; padding-inline: 14px; font-weight: 700; }
.ch-quick .ch-quick-gear { width: 60px; padding: 0; }
.ch-quick .ch-quick-side:focus-visible, .ch-quick .ch-quick-main:focus-visible { outline: 2px solid var(--wg-color-focus); outline-offset: 2px; }
.ch-app[data-app-design="studio"] .ch-quick .ch-quick-main { border: 0; border-radius: 5px; background: var(--wg-color-accent); box-shadow: none; color: var(--wg-color-accent-text); font-family: var(--wg-font-body); font-size: 0.98rem; letter-spacing: -0.025em; text-transform: none; }
.ch-app[data-app-design="studio"] .ch-quick .ch-quick-side { border: 1px solid var(--studio-rule); border-radius: 5px; background: transparent; box-shadow: none; color: var(--wg-color-text); font-family: var(--wg-font-body); letter-spacing: -0.02em; text-transform: none; }
.ch-app[data-app-design="studio"] .studio-mode-grid[data-quick="true"] .studio-mode[data-mode="online"] { grid-column: auto; }
@media (max-height: 640px) {
  .ch-quick .ch-quick-main, .ch-quick .ch-quick-side { min-height: 52px; }
  .ch-quick .ch-quick-gear { width: 52px; }
}
`;
