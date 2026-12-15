const STYLE_ID = "cc-game-styles";

const css = `
.cc-boot { display: flex; flex-direction: column; height: 100%; box-sizing: border-box; }
.cc-title { text-align: center; padding: 8px 12px 4px; }
.cc-title h1 { margin: 0; font: 700 28px/1.1 var(--wg-font-display); color: var(--wg-color-accent); letter-spacing: 0.02em; }
.cc-title p { margin: 4px 0 0; font: 14px/1.3 var(--wg-font-body); color: var(--wg-color-text-muted); }
.cc-arena { position: relative; flex: 1 1 auto; min-height: 0; touch-action: none; }
.cc-arena canvas { display: block; width: 100%; height: 100%; }
`;

export function injectGameStyles(
  doc: Pick<Document, "getElementById" | "createElement" | "head"> = document,
): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = css;
  doc.head.appendChild(style);
}
