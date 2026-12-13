import { type Square, squareName } from "@web-games/chess-core";
import type { Motion } from "@web-games/kit";
import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";
import { slidePiece } from "../motion/presets";
import { squareOrigin } from "./layout";

export interface CastleSlide {
  readonly from: Square;
  readonly to: Square;
  readonly key: number;
}

export interface CastleMotionInput {
  readonly svg: RefObject<SVGSVGElement | null>;
  readonly king: CastleSlide | null;
  readonly rook: CastleSlide | null;
  readonly flipped: boolean;
  readonly motion: Motion | null;
}

const distance = (from: Square, to: Square): number =>
  Math.max(Math.abs((from & 7) - (to & 7)), Math.abs((from >> 3) - (to >> 3)));

/**
 * Castling moves two pieces. Both slide from where they stood to where they landed, which also covers
 * Chess960 castles where one of them barely moves or the pair swaps places. Nothing is ever a capture here.
 */
export const useCastleMotion = (input: CastleMotionInput): void => {
  const { svg, king, rook, flipped, motion } = input;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new castle key plays once
  useEffect(() => {
    if (king === null || rook === null || motion === null) return;
    for (const slide of [king, rook]) {
      if (slide.from === slide.to) continue;
      const piece = svg.current?.querySelector<SVGElement>(
        `[data-piece-square="${squareName(slide.to)}"]`,
      );
      if (piece) {
        void slidePiece(
          motion,
          piece,
          squareOrigin(slide.from, flipped),
          squareOrigin(slide.to, flipped),
          distance(slide.from, slide.to),
        );
      }
    }
  }, [king?.key]);
};
