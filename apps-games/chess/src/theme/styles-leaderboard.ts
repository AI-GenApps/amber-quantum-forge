/** Daily memory leaderboard: day tabs, the ranked table, the pinned own row and its states. */
const leaderboardCss = `
.ch-lb { display: flex; flex-direction: column; gap: 12px; width: min(100%, 620px); margin-inline: auto; padding-inline: max(16px, env(safe-area-inset-left, 0px)) max(16px, env(safe-area-inset-right, 0px)); }
.ch-lb-intro { margin: 0; font-size: 0.88rem; }
.ch-lb-card { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.ch-lb-waiting { margin: 0 0 8px; padding: 6px 10px; border: 1px dashed var(--wg-color-border); border-radius: var(--wg-radius-md); color: var(--wg-color-accent); font-size: 0.86rem; font-weight: 600; }
.ch-lb-notice { margin: 8px 0; text-align: center; }
.ch-lb-problem { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.ch-lb-caption { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ch-lb-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.ch-lb-table th { padding: 4px 6px; color: var(--wg-color-text-muted); font-size: 0.74rem; font-weight: 600; letter-spacing: 0.04em; text-align: left; text-transform: uppercase; }
.ch-lb-table td { padding: 9px 6px; border-top: 1px solid var(--wg-color-border); }
.ch-lb-table th:nth-child(3), .ch-lb-table th:nth-child(4), .ch-lb-accuracy, .ch-lb-time { text-align: right; white-space: nowrap; }
.ch-lb-rank { width: 2.4em; font-weight: 700; color: var(--wg-color-accent); }
.ch-lb-name { max-width: 0; width: 100%; }
.ch-lb-namebox { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ch-lb-nick { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.ch-lb-you { flex: none; padding: 1px 7px; border: 1px solid var(--wg-color-accent); border-radius: 999px; color: var(--wg-color-accent); font-size: 0.7rem; font-weight: 700; text-transform: uppercase; }
.ch-lb-row[data-you="true"] td { background: var(--wg-color-surface); }
.ch-lb-row[data-you="true"] .ch-lb-nick { color: var(--wg-color-accent); }
.ch-lb-gap td { padding: 6px; border-top: 2px dashed var(--wg-color-border); color: var(--wg-color-text-muted); font-size: 0.74rem; text-align: center; text-transform: uppercase; letter-spacing: 0.04em; }
.ch-lb-table tfoot { position: sticky; bottom: 0; }
.ch-lb-table tfoot td { background: var(--wg-color-surface-raised); }
.ch-lb-table tfoot .ch-lb-row[data-you="true"] td { background: var(--wg-color-surface); }
.ch-train-leaderboard-slot { display: block; }
.ch-app[data-app-design="studio"] .ch-lb .ch-title { font-family: var(--wg-font-body); letter-spacing: -0.03em; text-transform: none; }
`;

const LEADERBOARD_STYLE_ID = "ch-leaderboard-styles";

export const injectLeaderboardStyles = (doc: Document = document): boolean => {
  if (doc.getElementById(LEADERBOARD_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = LEADERBOARD_STYLE_ID;
  style.textContent = leaderboardCss;
  doc.head.appendChild(style);
  return true;
};
