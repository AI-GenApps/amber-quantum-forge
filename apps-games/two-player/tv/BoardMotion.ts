import type { TvFrame } from "@repo/duo-protocol/tv";
import { useLayoutEffect, useRef } from "preact/hooks";
import { squareName } from "../../two-player-shared/src/games/74-chess/geometry";

export function useBoardMotion(board: TvFrame["board"]) {
  const root = useRef<HTMLDivElement>(null);
  const position = board && !("game" in board) ? board : undefined;
  const previous = useRef(position);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = position;
    if (!before || !position?.last || before.plies + 1 !== position.plies || !root.current) return;
    const { from, to } = position.last;
    const chess = "position" in position;
    if (
      chess &&
      (!("position" in before) || before.position.board[from] !== position.position.board[to])
    )
      return;
    if (!chess && !("squares" in before)) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const [start, end] = root.current.querySelectorAll<SVGRectElement>(".chs-last,.ck-trail");
    const selector = chess
      ? `[data-testid="chs-piece-p1-${squareName(to)}"]>g`
      : `[data-testid="public-checkers-piece-${to}"]>.ck-piece`;
    const piece = root.current.querySelector(selector);
    if (!piece || !start || !end) return;
    const scale = chess ? 100 / start.width.baseVal.value : 1;
    const dx = (start.x.baseVal.value - end.x.baseVal.value) * scale;
    const dy = (start.y.baseVal.value - end.y.baseVal.value) * scale;
    const slide = piece.animate(
      [{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }],
      {
        duration: 260,
        easing: "ease-out",
      },
    );
    const cancel = () => slide.cancel();
    reduced.addEventListener("change", cancel);
    return () => {
      reduced.removeEventListener("change", cancel);
      cancel();
    };
  }, [position]);
  return root;
}
