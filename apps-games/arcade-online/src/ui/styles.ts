export const ONLINE_STYLE_ID = "ao-online-styles";

/** Small stylesheet of the online components; colours and fonts come from the kit's `--wg-*` properties. */
export const onlineCss = `
.ao-stack { display: flex; flex-direction: column; gap: var(--wg-space); }
.ao-muted { margin: 0; color: var(--wg-color-text-muted); font-size: 0.875rem; }
.ao-body { margin: 0; }
.ao-error { margin: 0; color: var(--wg-color-danger); }
.ao-row { display: flex; align-items: center; justify-content: space-between; gap: var(--wg-space); }
.ao-actions { display: flex; flex-wrap: wrap; gap: var(--wg-space); justify-content: flex-end; }
.ao-social { display: flex; align-items: center; justify-content: center; gap: 10px; box-sizing: border-box; width: 100%; min-height: 48px; padding: 0 16px; border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); font: inherit; font-weight: 600; cursor: pointer; touch-action: manipulation; }
.ao-social:disabled { opacity: 0.5; cursor: default; }
.ao-social-apple { background: #000; color: #fff; border-color: #000; }
.ao-social-google { background: #fff; color: #1f1f1f; }
.ao-badge { display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box; min-height: 32px; padding: 0 12px; border: 1px solid var(--wg-color-border); border-radius: 999px; background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-size: 0.8125rem; cursor: pointer; touch-action: manipulation; }
.ao-badge-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--wg-color-text-muted); }
.ao-badge[data-status="synced"] .ao-badge-dot { background: var(--wg-color-success); }
.ao-badge[data-status="syncing"] .ao-badge-dot { background: var(--wg-color-accent); }
.ao-badge[data-status="error"] .ao-badge-dot, .ao-badge[data-status="conflict"] .ao-badge-dot { background: var(--wg-color-danger); }
.ao-board { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.ao-board-row { display: grid; grid-template-columns: 2.5rem 1fr auto; align-items: center; gap: var(--wg-space); padding: 8px 12px; border-radius: var(--wg-radius-sm); background: var(--wg-color-surface); }
.ao-board-row[data-me="true"] { outline: 2px solid var(--wg-color-accent); }
.ao-board-rank { font-family: var(--wg-font-display); font-variant-numeric: tabular-nums; }
.ao-board-score { font-variant-numeric: tabular-nums; font-weight: 600; }
`;

export interface StyleHost {
  readonly head: { appendChild(node: never): unknown };
  getElementById?(id: string): unknown;
  createElement(tag: "style"): { id: string; textContent: string | null };
}

/** Adds the stylesheet to `<head>` once. Returns true when this call added it. */
export const injectOnlineStyles = (doc: StyleHost = document as unknown as StyleHost): boolean => {
  if (doc.getElementById?.(ONLINE_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = ONLINE_STYLE_ID;
  style.textContent = onlineCss;
  doc.head.appendChild(style as never);
  return true;
};
