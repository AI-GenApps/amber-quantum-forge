import {
  PAWN,
  type Piece,
  pieceAt,
  pieceType,
  type Square,
  squareName,
} from "@web-games/chess-core";
import type { Motion } from "@web-games/kit";
import type { RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { squareOrigin } from "../board/layout";
import { fadeCaptured, pulseCheck, slidePiece } from "./presets";

export interface SlideLike {
  readonly from: Square;
  readonly to: Square;
  readonly key: number;
}

export interface BoardGhost {
  readonly piece: Piece;
  readonly square: Square;
  readonly key: number;
}

export interface BoardMotionInput {
  readonly svg: RefObject<SVGSVGElement | null>;
  readonly board: Uint8Array;
  readonly slide: SlideLike | null;
  readonly checkSquare: Square | null;
  readonly flipped: boolean;
  readonly motion: Motion | null;
}

const distance = (from: Square, to: Square): number =>
  Math.max(Math.abs((from & 7) - (to & 7)), Math.abs((from >> 3) - (to >> 3)));

export const capturedSquare = (before: Uint8Array, from: Square, to: Square): Square | null => {
  if (pieceAt(before, to) !== 0) return to;
  const mover = pieceAt(before, from);
  if (pieceType(mover) === PAWN && (from & 7) !== (to & 7)) return (from & 56) | (to & 7);
  return null;
};

export const useBoardMotion = (input: BoardMotionInput): BoardGhost | null => {
  const { svg, board, slide, checkSquare, flipped, motion } = input;
  const previous = useRef<Uint8Array>(board);
  const [ghost, setGhost] = useState<BoardGhost | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each new slide key plays one tween
  useEffect(() => {
    if (slide === null || motion === null) return;
    const before = previous.current;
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
    const taken = capturedSquare(before, slide.from, slide.to);
    if (taken !== null && !motion.reduced) {
      setGhost({ piece: pieceAt(before, taken), square: taken, key: slide.key });
    }
  }, [slide?.key]);

  useEffect(() => {
    previous.current = board;
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: one fade per ghost key
  useEffect(() => {
    if (ghost === null || motion === null) return;
    const element = svg.current?.querySelector<SVGElement>("[data-ghost-square]");
    if (!element) {
      setGhost(null);
      return;
    }
    void fadeCaptured(motion, element).then(() => setGhost(null));
  }, [ghost?.key]);

  useEffect(() => {
    if (checkSquare === null || motion === null) return;
    const ring = svg.current?.querySelector<SVGElement>("[data-check-ring]");
    if (ring) void pulseCheck(motion, ring);
  }, [checkSquare, motion, svg]);

  return ghost;
};
