/**
 * Pass and Play seating. Side by side keeps the single shared toolbar at the bottom. Face to face is
 * point-symmetric: [bar][name tag][board][name tag][bar], with the top player's tag and bar (and any
 * dialog they open) turned half a turn so Black reads them from across the table.
 */
export const seatingCss = `
.ch-sheet-rotated { transform: rotate(180deg); }
.ch-panel[data-rotated="true"], .ch-tools--player[data-rotated="true"] { transform: rotate(180deg); }
.ch-tools--player { grid-auto-flow: row; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: stretch; }
.ch-tools--player[data-bar="top"] { grid-area: topbar; }
.ch-tools--player[data-bar="bottom"] { grid-area: bottombar; }
.ch-game .ch-tools--player .ch-tool { min-height: 44px; flex-direction: row; gap: 5px; padding: 4px 4px; font-size: 0.7rem; }
.ch-game .ch-tools--player .ch-tool svg { width: 16px; height: 16px; }
.ch-bar-note { grid-column: span 2; display: flex; align-items: center; margin: 0; min-width: 0; font-size: 0.78rem; font-weight: 700; line-height: 1.2; color: var(--wg-color-accent); }
.ch-tools--player[data-draw="sent"] .ch-bar-note { grid-column: span 3; }
.ch-game-grid[data-seating="face"] { --ch-seat-extra: 52px; grid-template-rows: auto auto auto auto auto auto auto minmax(3.6rem, 1fr); grid-template-areas: "bar" "topbar" "top" "board" "bottom" "bottombar" "status" "moves"; }
@media (min-width: 900px) and (min-aspect-ratio: 1/1) {
  .ch-game-grid[data-seating="face"] { --ch-seat-extra: 0px; grid-template-rows: auto auto auto auto minmax(0, 1fr) auto auto; grid-template-areas: "bar bar" "board topbar" "board top" "board status" "board moves" "board bottom" "board bottombar"; }
}
`;
