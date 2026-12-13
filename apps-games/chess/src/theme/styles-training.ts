/** Memory training: hub, the three round phases and the analysis marks. */
const trainingCss = `
.ch-train, .ch-train-hub { display: flex; flex-direction: column; gap: 12px; width: min(100%, 620px); margin-inline: auto; padding-inline: max(16px, env(safe-area-inset-left, 0px)) max(16px, env(safe-area-inset-right, 0px)); }
.ch-train-intro { margin: 0; }
.ch-train-card { display: flex; flex-direction: column; gap: 8px; }
.ch-train-card .ch-muted { font-size: 0.86rem; }
.ch-train-line { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-weight: 600; }
.ch-train-streak { color: var(--wg-color-accent); }
.ch-train-card-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.ch-train-tiers { display: flex; flex-direction: column; gap: 8px; margin: 10px 0 0; padding: 0; list-style: none; }
.ch-train-tier { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 56px; padding: 8px 12px; border: 1px solid var(--wg-color-border); border-radius: var(--wg-radius-md); background: var(--wg-color-surface-raised); color: var(--wg-color-text); font: inherit; text-align: left; cursor: pointer; }
.ch-train-tier:active { transform: translateY(1px); }
.ch-train-tier-copy { display: flex; flex: 1; flex-direction: column; gap: 1px; min-width: 0; }
.ch-train-tier-name { font-weight: 700; }
.ch-train-tier-best { color: var(--wg-color-accent); font-size: 0.82rem; font-weight: 600; white-space: nowrap; }
.ch-train-tier-best[data-best=""] { color: var(--wg-color-text-muted); font-weight: 500; }

.ch-train-body { display: flex; flex-direction: column; gap: 10px; }
.ch-train-step { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0; font-family: var(--wg-font-display); font-size: 1.02rem; font-weight: 700; }
.ch-train-badge-note { color: var(--wg-color-text-muted); font-family: var(--wg-font-body); font-size: 0.8rem; font-weight: 500; }
.ch-train-phase { display: flex; flex-direction: column; gap: 10px; }
.ch-train-hint { margin: 0; color: var(--wg-color-text-muted); font-size: 0.88rem; }
.ch-train-frame { --ch-board-size: min(100%, 560px, max(260px, calc(100dvh - 420px))); }
.ch-train-board [role="gridcell"] { outline: none; touch-action: manipulation; }
.ch-train-board [role="gridcell"]:focus-visible .ch-square { stroke: var(--wg-color-focus); stroke-width: 6; }
.ch-train-piece { opacity: 1; transition: opacity var(--ch-duration-sheet, 220ms) ease-out; }
.ch-train-board[data-fading="true"] .ch-train-piece { opacity: 0; }
.ch-train-timer { display: flex; align-items: center; gap: 12px; }
.ch-train-timer .wg-progress { flex: 1; }
.ch-train-timer-value { min-width: 3ch; font-family: var(--ch-font-mono); font-size: 1.5rem; font-weight: 700; color: var(--wg-color-accent); font-variant-numeric: tabular-nums; }

.ch-train-palette { display: flex; flex-direction: column; gap: 6px; }
.ch-train-palette-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
.ch-train-tool { aspect-ratio: 1 / 1; min-height: 44px; padding: 2px; border: 2px solid var(--wg-color-border); border-radius: 10px; background: var(--wg-color-surface); cursor: pointer; touch-action: manipulation; }
.ch-train-tool[aria-pressed="true"], .ch-train-eraser[aria-pressed="true"] { border-color: var(--wg-color-accent); background: var(--wg-color-surface-raised); box-shadow: 0 0 0 2px var(--wg-color-accent); }
.ch-train-tool svg { display: block; }
.ch-train-palette-extra { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ch-train-eraser { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; border: 2px solid var(--wg-color-border); border-radius: var(--wg-radius-md); background: var(--wg-color-surface); color: var(--wg-color-text); font: inherit; font-weight: 600; cursor: pointer; }
.ch-train-clear { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 48px; padding-inline: 6px; letter-spacing: 0.02em; white-space: nowrap; }
.ch-train-count { margin-left: 8px; font-size: 0.78rem; font-weight: 500; opacity: 0.8; }

.ch-train-score { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-top: 4px; }
.ch-train-score-label { color: var(--wg-color-text-muted); font-size: 0.9rem; }
.ch-train-score-value { font-family: var(--wg-font-display); font-size: 2.4rem; line-height: 1; color: var(--wg-color-accent); }
.ch-train-legend { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
.ch-train-chip { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 3px 8px; border: 1px solid var(--wg-color-border); border-radius: 999px; background: var(--wg-color-surface); font-size: 0.8rem; }
.ch-train-chip svg { flex: none; }
.ch-train-notes { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; color: var(--wg-color-text-muted); font-size: 0.88rem; }
.ch-train-notes:empty { display: none; }
.ch-train-actions { display: flex; flex-direction: column; gap: 8px; }
.ch-train-actions-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }

.ch-train-mark { pointer-events: none; }
.ch-train-mark .ch-train-tint { fill-opacity: 0.34; }
.ch-train-mark .ch-train-edge { stroke-width: 6; }
.ch-train-mark--correct .ch-train-tint { fill: var(--wg-color-success); }
.ch-train-mark--correct .ch-train-edge { stroke: var(--wg-color-success); }
.ch-train-mark--wrong-piece .ch-train-tint { fill: var(--wg-color-accent); }
.ch-train-mark--wrong-piece .ch-train-edge { stroke: var(--wg-color-accent); }
.ch-train-mark--missing .ch-train-tint { fill: #5eb5f5; fill-opacity: 0.22; }
.ch-train-mark--missing .ch-train-edge { stroke: #5eb5f5; stroke-dasharray: 12 8; }
.ch-train-mark--extra .ch-train-tint { fill: var(--wg-color-danger); }
.ch-train-mark--extra .ch-train-edge { stroke: var(--wg-color-danger); }
.ch-train-badge { pointer-events: none; }
.ch-train-badge circle { stroke: var(--wg-color-background); stroke-width: 3; }
.ch-train-badge path { stroke: var(--wg-color-background); stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
.ch-train-badge--correct circle { fill: var(--wg-color-success); }
.ch-train-badge--wrong-piece circle { fill: var(--wg-color-accent); }
.ch-train-badge--missing circle { fill: #5eb5f5; }
.ch-train-badge--extra circle { fill: var(--wg-color-danger); }
.ch-train-ghost { pointer-events: none; }

.ch-app[data-app-design="studio"] .studio-training-button { margin-top: 0; }
.ch-app[data-app-design="studio"] .ch-train .ch-title, .ch-app[data-app-design="studio"] .ch-train-hub .ch-title { font-family: var(--wg-font-body); letter-spacing: -0.03em; text-transform: none; }
`;

const TRAINING_STYLE_ID = "ch-training-styles";

export const injectTrainingStyles = (doc: Document = document): boolean => {
  if (doc.getElementById(TRAINING_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = TRAINING_STYLE_ID;
  style.textContent = trainingCss;
  doc.head.appendChild(style);
  return true;
};
