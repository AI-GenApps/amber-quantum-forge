import type { Audience } from "@repo/duo-protocol/tv";
import { ink } from "./art";
import { chase } from "./Chase";
import { backgammon, box, sheet } from "./DiceBoards";
import { bloom, pairs, walls } from "./Grid";
import { boardText } from "./messages/board";

function draw(v: Audience, names: string[]) {
  switch (v.game) {
    case "wall-dash":
      return walls(v, names);
    case "pair-flip":
      return pairs(v);
    case "dot-bloom":
      return bloom(v, names);
    case "card-chase":
      return chase(v, names);
    case "dice-sheet-2":
      return sheet(v, names);
    case "shut-the-box":
      return box(v, names);
    case "backgammon":
      return backgammon(v, names);
  }
}
export function AudienceBoard({ board, names }: { board: Audience; names: string[] }) {
  return (
    <svg
      viewBox="0 0 600 600"
      role="img"
      aria-label={boardText.names[board.game]}
      data-move={board.seq}
    >
      <rect width="600" height="600" rx="25" fill={ink} />
      {draw(board, names)}
    </svg>
  );
}
